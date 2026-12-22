import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { useGetGstStatesQuery } from '../../../features/gst/gstApi'
import Modal from '../ui/Modal'
import { useCreateHospitalMutation, useUpdateHospitalMutation } from '../../../features/hospitals/hospitalsApi'
import FormField from '../ui/FormField'
import FormSelect from '../ui/FormSelect'
import FormCheckbox from '../ui/FormCheckbox'
import { applyServerErrors } from '../../lib/formErrors'
import { mobileField, optionalEmail, optionalString, requiredString, tenDigitPhoneField } from '../../lib/validators'
import { phoneDigits } from '../../lib/inputFilters'

// 15 character: 2 digit state + 5 letters + 4 digits + letter + 1-9/A-Z + Z + letter/digit
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

const schema = z
  .object({
    name: requiredString('Name', 200),
    state_code: z.string().min(1, 'State is required'), // stays a string (codes like "05")
    city: requiredString('City', 100),
    address: requiredString('Address', 500),
    gstin: z
      .string()
      .trim()
      .refine((v) => v === '' || GSTIN_RE.test(v), 'Enter a valid 15-character GSTIN')
      .transform((v) => (v === '' ? null : v)),
    pincode: z
      .string()
      .trim()
      .refine((v) => v === '' || /^\d{6}$/.test(v), 'Pincode must be exactly 6 digits')
      .transform((v) => (v === '' ? null : v)),
    contact_person: optionalString('Contact person', 150),
    phone: tenDigitPhoneField(),
    email: optionalEmail(150),
    ot_contact_name: optionalString('OT contact name', 120),
    ot_contact_phone: mobileField(),
    is_active: z.boolean(),
  })
  // The first 2 digits of the GSTIN must match the state code
  .superRefine((v, ctx) => {
    if (v.gstin && v.state_code && v.gstin.slice(0, 2) !== v.state_code) {
      ctx.addIssue({
        code: 'custom',
        path: ['gstin'],
        message: 'First 2 digits of GSTIN must match the selected state code',
      })
    }
    // OT contact name and phone go together (the phone is the 2nd OTP number for deliveries)
    if (v.ot_contact_phone && !v.ot_contact_name) {
      ctx.addIssue({ code: 'custom', path: ['ot_contact_name'], message: 'Enter the OT contact name' })
    }
    if (v.ot_contact_name && !v.ot_contact_phone) {
      ctx.addIssue({ code: 'custom', path: ['ot_contact_phone'], message: 'Enter the OT contact phone' })
    }
  })

// Outer component: waits until the state list has loaded
export default function HospitalFormModal({ hospital, onClose }) {
  const isEdit = Boolean(hospital)
  const { data, isLoading, isError } = useGetGstStatesQuery()

  if (isLoading || isError) {
    return (
      <Modal title={isEdit ? 'Edit hospital' : 'Add hospital'} onClose={onClose}>
        <p className={`text-sm ${isError ? 'text-red-600' : 'text-gray-500'}`}>
          {isError ? 'Could not load states. Please close and try again.' : 'Loading...'}
        </p>
      </Modal>
    )
  }

  return <HospitalForm hospital={hospital} stateOptions={data?.data ?? []} onClose={onClose} />
}

function HospitalForm({ hospital, stateOptions, onClose }) {
  const isEdit = Boolean(hospital)

  const [createHospital] = useCreateHospitalMutation()
  const [updateHospital] = useUpdateHospitalMutation()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: hospital?.name ?? '',
      state_code: String(hospital?.state_code ?? ''),
      city: hospital?.city ?? '',
      address: hospital?.address ?? '',
      gstin: hospital?.gstin ?? '',
      pincode: hospital?.pincode ?? '',
      contact_person: hospital?.contact_person ?? '',
      phone: phoneDigits(hospital?.phone),
      email: hospital?.email ?? '',
      ot_contact_name: hospital?.ot_contact_name ?? '',
      ot_contact_phone: phoneDigits(hospital?.ot_contact_phone),
      is_active: hospital?.is_active ?? true,
    },
  })

  const onSubmit = async (values) => {
    try {
      if (isEdit) {
        await updateHospital({ id: hospital.id, ...values }).unwrap()
        toast.success('Hospital updated.')
      } else {
        const res = await createHospital(values).unwrap()
        toast.success('Hospital created.')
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
    <Modal title={isEdit ? 'Edit hospital' : 'Add hospital'} onClose={onClose} locked={isSubmitting}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <FormField label="Hospital name" registration={register('name')} error={errors.name} maxLength={200} />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelect
            label="State"
            registration={register('state_code')}
            error={errors.state_code}
            options={[{ value: '', label: 'Select state' }, ...stateOptions]}
          />
          <FormField
            label="City"
            registration={register('city')}
            error={errors.city}
            filter="name"
            maxLength={100}
          />
          <FormField
            label="GSTIN (optional)"
            registration={register('gstin')}
            error={errors.gstin}
            filter="gstin"
            maxLength={15}
            placeholder="24AABCU9603R1ZT"
          />
          <FormField
            label="Pincode (optional)"
            registration={register('pincode')}
            error={errors.pincode}
            filter="digits"
            maxLength={6}
          />
        </div>

        <FormField label="Address" registration={register('address')} error={errors.address} maxLength={500} />

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            label="Contact person (optional)"
            registration={register('contact_person')}
            error={errors.contact_person}
            filter="name"
            maxLength={150}
          />
          <FormField
            label="Phone (optional)"
            registration={register('phone')}
            error={errors.phone}
            filter="phone"
          />
          <FormField
            label="Email (optional)"
            registration={register('email')}
            error={errors.email}
            filter="email"
            maxLength={150}
          />
        </div>

        <div>
          <p className="label mb-1">OT contact (optional)</p>
          <p className="mb-2 text-xs text-slate-500">
            On delivery the OTP also goes to this number, along with the doctor's phone.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="OT contact name"
              registration={register('ot_contact_name')}
              error={errors.ot_contact_name}
              filter="name"
              maxLength={120}
            />
            <FormField
              label="OT contact phone"
              registration={register('ot_contact_phone')}
              error={errors.ot_contact_phone}
              filter="phone"
            />
          </div>
        </div>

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