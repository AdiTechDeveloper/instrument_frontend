import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { useGetHospitalOptionsQuery } from '../../../features/hospitals/hospitalsApi'
import { useCreateDoctorMutation, useUpdateDoctorMutation } from '../../../features/doctors/doctorsApi'
import { applyServerErrors } from '../../lib/formErrors'
import FormCheckboxGroup from '../ui/FormCheckboxGroup'
import FormField from '../ui/FormField'
import FormCheckbox from '../ui/FormCheckbox'
import { mobileField, optionalEmail, optionalString, requiredString } from '../../lib/validators'
import { phoneDigits } from '../../lib/inputFilters'
import Modal from '../ui/Modal'
import useAddNew, { useDraft } from '../../hooks/useAddNew'


const schema = z.object({
  name: requiredString('Name', 150),
  speciality: optionalString('Speciality', 120),
  registration_no: z
    .string()
    .trim()
    .max(50, 'Registration number must be at most 50 characters')
    .regex(/^[A-Za-z0-9\-/.]*$/, 'Only letters, numbers and - / . are allowed')
    .transform((v) => (v === '' ? null : v)),
  phone: mobileField(),
  email: optionalEmail(150),
  hospital_ids: z.array(z.number()),
  is_active: z.boolean(),
})

// Hospital ids of the doctor being edited.
// The response may have hospitals as objects (doctor.hospitals) or plain ids (doctor.hospital_ids); both work.
const getHospitalIds = (doctor) =>
  (doctor?.hospitals?.map((h) => h.id) ?? doctor?.hospital_ids ?? []).map(Number)

// Outer component: waits until the hospital list has loaded
// initial: values for a new doctor (e.g. the hospital when added from a sale)
export default function DoctorFormModal({ doctor, initial, onClose }) {
  const isEdit = Boolean(doctor)
  const { data, isLoading, isError } = useGetHospitalOptionsQuery()

  if (isLoading || isError) {
    return (
      <Modal title={isEdit ? 'Edit doctor' : 'Add doctor'} onClose={onClose}>
        <p className={`text-sm ${isError ? 'text-red-600' : 'text-gray-500'}`}>
          {isError ? 'Could not load hospitals. Please close and try again.' : 'Loading...'}
        </p>
      </Modal>
    )
  }

  return <DoctorForm doctor={doctor} initial={initial} hospitalOptions={data?.data ?? []} onClose={onClose} />
}

function DoctorForm({ doctor, initial, hospitalOptions, onClose }) {
  const isEdit = Boolean(doctor)

  const [createDoctor] = useCreateDoctorMutation()
  const [updateDoctor] = useUpdateDoctorMutation()

  // "+ Add new hospital": the Doctors page reopens this form from the draft, with the new hospital ticked
  const { draft, picked } = useDraft('doctor-form')
  const restoredForm = draft
    ? { ...draft.form, hospital_ids: [...new Set([...draft.form.hospital_ids, ...(picked ? [Number(picked.id)] : [])])] }
    : null

  const {
    register,
    control,
    handleSubmit,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: restoredForm ?? {
      name: doctor?.name ?? '',
      speciality: doctor?.speciality ?? '',
      registration_no: doctor?.registration_no ?? '',
      phone: phoneDigits(doctor?.phone),
      email: doctor?.email ?? '',
      hospital_ids: getHospitalIds(doctor),
      is_active: doctor?.is_active ?? true,
      ...initial,
    },
  })

  const { canAdd, addNew } = useAddNew('doctor-form', () => ({
    doctor: doctor ?? null,
    form: getValues(),
  }))

  const onSubmit = async (values) => {
    try {
      if (isEdit) {
        await updateDoctor({ id: doctor.id, ...values }).unwrap()
        toast.success('Doctor updated.')
      } else {
        const res = await createDoctor(values).unwrap()
        toast.success('Doctor created.')
        // The new record goes back to a form that asked for it ("+ Add new" in a dropdown)
        onClose(res.data)
        return
      }
      onClose()
    } catch (err) {
      applyServerErrors(err?.data, setError)
    }
  }

  return (
    <Modal title={isEdit ? 'Edit doctor' : 'Add doctor'} onClose={onClose} locked={isSubmitting}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Name"
            registration={register('name')}
            error={errors.name}
            filter="name"
            maxLength={150}
            placeholder="Dr. Alex Example"
          />
          <FormField
            label="Speciality (optional)"
            registration={register('speciality')}
            error={errors.speciality}
            maxLength={120}
          />
          <FormField
            label="Registration no. (optional)"
            registration={register('registration_no')}
            error={errors.registration_no}
            filter="regNo"
            maxLength={50}
            placeholder="GMC-12345"
          />
          <FormField
            label="Phone (optional)"
            registration={register('phone')}
            error={errors.phone}
            filter="phone"
          />
        </div>

        <FormField
          label="Email (optional)"
          registration={register('email')}
          error={errors.email}
          filter="email"
          maxLength={150}
        />

        <Controller
          name="hospital_ids"
          control={control}
          render={({ field }) => (
            <FormCheckboxGroup
              label="Hospitals (optional)"
              options={hospitalOptions}
              value={field.value}
              onChange={field.onChange}
              error={errors.hospital_ids}
              emptyText="No hospitals added yet"
            />
          )}
        />
        {canAdd('hospital') && (
          <button type="button" onClick={() => addNew('hospital', 'picked_hospital')} className="link-action -mt-2 text-sm">
            + Add new hospital
          </button>
        )}

        <FormCheckbox label="Active" registration={register('is_active')} />

        <div className="flex justify-end gap-3 border-t pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="btn btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary"
          >
            {isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create'}
          </button>
        </div>
      </form>
    </Modal>
  )
}