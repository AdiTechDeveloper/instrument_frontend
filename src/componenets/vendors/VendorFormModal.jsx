import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { EyeOff } from 'lucide-react'
import Modal from '../ui/Modal'
import FormField from '../ui/FormField'
import FormCheckbox from '../ui/FormCheckbox'
import { requiredString, optionalString, optionalEmail, phoneField } from '../../lib/validators'
import { applyServerErrors } from '../../lib/formErrors'
import { useCreateVendorMutation, useUpdateVendorMutation } from '../../../features/vendors/vendorsApi'

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

const baseSchema = {
  alias_name: requiredString('Alias', 60),
  is_active: z.boolean(),
}

const identitySchema = {
  name: requiredString('Name', 150),
  contact_person: optionalString('Contact person', 120),
  phone: phoneField(30),
  email: optionalEmail(150),
  address: optionalString('Address', 500),
  gstin: z
    .string()
    .trim()
    .refine((v) => v === '' || GSTIN_RE.test(v), 'Enter a valid 15-character GSTIN')
    .transform((v) => (v === '' ? null : v)),
}

/**
 * Naya vendor: saari details (bharne wala unhe jaanta hi hai).
 * Edit: asli details sirf vendors.view_identity wale ko dikhti hain (backend `identity_visible` bhejta hai).
 * Bina permission ke edit mein sirf alias aur active badal sakte hain; backend baaki fields ignore karta hai.
 */
export default function VendorFormModal({ vendor, onClose }) {
  const isEdit = Boolean(vendor)
  const showIdentity = !isEdit || vendor.identity_visible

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
        phone: vendor?.phone ?? '',
        email: vendor?.email ?? '',
        address: vendor?.address ?? '',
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
        await createVendor(values).unwrap()
        toast.success('Vendor created.')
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
                label="GSTIN (optional)"
                registration={register('gstin')}
                error={errors.gstin}
                filter="gstin"
                maxLength={15}
              />
              <FormField
                label="Contact person (optional)"
                registration={register('contact_person')}
                error={errors.contact_person}
                filter="name"
                maxLength={120}
              />
              <FormField
                label="Phone (optional)"
                registration={register('phone')}
                error={errors.phone}
                filter="phone"
                maxLength={30}
              />
              <FormField
                label="Email (optional)"
                registration={register('email')}
                error={errors.email}
                filter="email"
                maxLength={150}
              />
            </div>
            <FormField
              label="Address (optional)"
              registration={register('address')}
              error={errors.address}
              maxLength={500}
            />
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
