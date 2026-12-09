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
import { optionalEmail, optionalString, phoneField, requiredString } from '../../lib/validators'
import Modal from '../ui/Modal'


const schema = z.object({
  name: requiredString('Name', 150),
  speciality: optionalString('Speciality', 120),
  registration_no: z
    .string()
    .trim()
    .max(50, 'Registration number must be at most 50 characters')
    .regex(/^[A-Za-z0-9\-/.]*$/, 'Only letters, numbers and - / . are allowed')
    .transform((v) => (v === '' ? null : v)),
  phone: phoneField(30),
  email: optionalEmail(150),
  hospital_ids: z.array(z.number()),
  is_active: z.boolean(),
})

// Edit ke waqt doctor ke hospitals ki ids nikalna.
// Response mein hospitals objects ke roop mein ho (doctor.hospitals) ya seedha ids (doctor.hospital_ids), dono chalenge.
const getHospitalIds = (doctor) =>
  (doctor?.hospitals?.map((h) => h.id) ?? doctor?.hospital_ids ?? []).map(Number)

// Bahar wala component: hospitals ki list aane tak ruka rehta hai
export default function DoctorFormModal({ doctor, onClose }) {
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

  return <DoctorForm doctor={doctor} hospitalOptions={data?.data ?? []} onClose={onClose} />
}

function DoctorForm({ doctor, hospitalOptions, onClose }) {
  const isEdit = Boolean(doctor)

  const [createDoctor] = useCreateDoctorMutation()
  const [updateDoctor] = useUpdateDoctorMutation()

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: doctor?.name ?? '',
      speciality: doctor?.speciality ?? '',
      registration_no: doctor?.registration_no ?? '',
      phone: doctor?.phone ?? '',
      email: doctor?.email ?? '',
      hospital_ids: getHospitalIds(doctor),
      is_active: doctor?.is_active ?? true,
    },
  })

  const onSubmit = async (values) => {
    try {
      if (isEdit) {
        await updateDoctor({ id: doctor.id, ...values }).unwrap()
        toast.success('Doctor updated.')
      } else {
        await createDoctor(values).unwrap()
        toast.success('Doctor created.')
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
            maxLength={30}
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

        <FormCheckbox label="Active" registration={register('is_active')} />

        <div className="flex justify-end gap-3 border-t pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded border px-4 py-2 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create'}
          </button>
        </div>
      </form>
    </Modal>
  )
}