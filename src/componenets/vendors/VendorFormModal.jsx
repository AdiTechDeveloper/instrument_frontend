import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { EyeOff } from 'lucide-react'
import Modal from '../ui/Modal'
import FormField from '../ui/FormField'
import FormCheckbox from '../ui/FormCheckbox'
import FormSelect from '../ui/FormSelect'
import { requiredString, optionalString, mobileField } from '../../lib/validators'
import { phoneDigits } from '../../lib/inputFilters'
import { applyServerErrors } from '../../lib/formErrors'
import { useCreateVendorMutation, useUpdateVendorMutation } from '../../../features/vendors/vendorsApi'
import { useGetGstStatesQuery } from '../../../features/gst/gstApi'

// Indian mobile: 10 digits starting with 6/7/8/9 (+91 in front is fine). The backend checks the same.

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

const baseSchema = {
  alias_name: requiredString('Alias', 60),
  is_active: z.boolean(),
}

// Machines are sent to the vendor, so full details are required (except GSTIN and address line 3).
const identitySchema = {
  name: requiredString('Real name', 150),
  contact_person: requiredString('Contact person', 120),
  phone: mobileField({ required: true, label: 'Phone' }),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email').max(150),
  address_line1: requiredString('Address line 1 (building / shop no.)', 150),
  address_line2: requiredString('Address line 2 (area / road)', 150),
  address_line3: optionalString('Address line 3', 150),
  city: requiredString('City', 100),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  state_code: z.string().min(1, 'Choose the state'),
  gstin: z
    .string()
    .trim()
    .refine((v) => v === '' || GSTIN_RE.test(v), 'Enter a valid 15-character GSTIN')
    .transform((v) => (v === '' ? null : v)),
}

/**
 * New vendor: all details (the person entering them knows them anyway).
 * Edit: the real details show only with vendors.view_identity (the backend sends `identity_visible`).
 * Without it, edit can change only the alias and active; the backend ignores the other fields.
 */
export default function VendorFormModal({ vendor, onClose }) {
  const isEdit = Boolean(vendor)
  const showIdentity = !isEdit || vendor.identity_visible

  const { data: states } = useGetGstStatesQuery()
  const [createVendor] = useCreateVendorMutation()
  const [updateVendor] = useUpdateVendorMutation()

  const schema = z.object(showIdentity ? { ...baseSchema, ...identitySchema } : baseSchema)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      alias_name: vendor?.alias_name ?? '',
      is_active: vendor?.is_active ?? true,
      ...(showIdentity && {
        name: vendor?.name ?? '',
        contact_person: vendor?.contact_person ?? '',
        phone: phoneDigits(vendor?.phone),
        email: vendor?.email ?? '',
        address_line1: vendor?.address_line1 ?? '',
        address_line2: vendor?.address_line2 ?? '',
        address_line3: vendor?.address_line3 ?? '',
        city: vendor?.city ?? '',
        pincode: vendor?.pincode ?? '',
        state_code: vendor?.state_code ?? '24',
        gstin: vendor?.gstin ?? '',
      }),
    },
  })

  const onSubmit = async (values) => {
    try {
      if (isEdit) {
        await updateVendor({ id: vendor.id, ...values }).unwrap()
        toast.success('Vendor updated.')
      } else {
        const res = await createVendor(values).unwrap()
        toast.success('Vendor created.')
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
    <Modal title={isEdit ? 'Edit vendor' : 'Add vendor'} onClose={onClose} locked={isSubmitting}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          label="Alias name"
          registration={register('alias_name')}
          error={errors.alias_name}
          maxLength={60}
          placeholder="e.g. Vendor A (most users see only this)"
        />

        {showIdentity ? (
          <>
            {!isEdit && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Real name and contact details are visible only to users with the "view identity" permission.
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Real name" registration={register('name')} error={errors.name} maxLength={150} />
              <FormField
                label="GSTIN (optional, must match the state)"
                registration={register('gstin')}
                error={errors.gstin}
                filter="gstin"
                maxLength={15}
              />
              <FormField
                label="Contact person"
                registration={register('contact_person')}
                error={errors.contact_person}
                filter="name"
                maxLength={120}
              />
              <FormField
                label="Mobile number"
                registration={register('phone')}
                error={errors.phone}
                filter="phone"
                placeholder="9825000000"
              />
              <FormField
                label="Email"
                registration={register('email')}
                error={errors.email}
                filter="email"
                maxLength={150}
              />
            </div>
            <div className="space-y-3 rounded-lg border p-3">
              <p className="text-sm font-medium">Address</p>
              <FormField label="Address line 1 (building / shop no.)" registration={register('address_line1')} error={errors.address_line1} maxLength={150} placeholder="12, Shanti Estate" />
              <FormField label="Address line 2 (area / road)" registration={register('address_line2')} error={errors.address_line2} maxLength={150} placeholder="Near Sola Bridge, S G Highway" />
              <FormField label="Address line 3 (landmark, optional)" registration={register('address_line3')} error={errors.address_line3} maxLength={150} />
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField label="City" registration={register('city')} error={errors.city} filter="name" maxLength={100} />
                <FormField label="Pincode" registration={register('pincode')} error={errors.pincode} filter="digits" maxLength={6} />
                <FormSelect
                  label="State"
                  registration={register('state_code')}
                  error={errors.state_code}
                  options={[{ value: '', label: states ? 'Choose state' : 'Loading...' }, ...(states?.data ?? [])]}
                />
              </div>
            </div>
          </>
        ) : (
          <p className="flex items-center gap-2 rounded-lg border bg-slate-50 p-3 text-sm text-slate-600">
            <EyeOff size={16} className="shrink-0" />
            The vendor's real details are hidden. You can change only the alias and status.
          </p>
        )}

        <FormCheckbox label="Active" registration={register('is_active')} />

        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} disabled={isSubmitting} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary">
            {isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
