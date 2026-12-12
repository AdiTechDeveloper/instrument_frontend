import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import Modal from '../ui/Modal'
import FormField from '../ui/FormField'
import FormSelect from '../ui/FormSelect'
import FormCheckbox from '../ui/FormCheckbox'
import {
  requiredString,
  nameField,
  optionalString,
  optionalEmail,
  phoneField,
  urlField,
} from '../../lib/validators'
import { applyServerErrors } from '../../lib/formErrors'
import {
  useCreateManufacturerMutation,
  useUpdateManufacturerMutation,
} from '../../../features/manufacturers/manufacturersApi'

const CURRENCIES = ['INR', 'USD', 'EUR', 'JPY', 'GBP']

const schema = z.object({
  name: requiredString('Name', 150),
  short_code: z
    .string()
    .trim()
    .regex(/^[A-Z]{2,6}$/, 'Short code must be 2 to 6 capital letters'),
  country: nameField('Country', 80),
  default_currency: z.enum(CURRENCIES, { message: 'Select a currency' }),
  contact_person: optionalString('Contact person', 150),
  phone: phoneField(30),
  email: optionalEmail(150),
  website: urlField(255),
  address: optionalString('Address', 500),
  is_active: z.boolean(),
})

export default function ManufacturerFormModal({ manufacturer, onClose }) {
  const isEdit = Boolean(manufacturer)

  const [createManufacturer] = useCreateManufacturerMutation()
  const [updateManufacturer] = useUpdateManufacturerMutation()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: manufacturer?.name ?? '',
      short_code: manufacturer?.short_code ?? '',
      country: manufacturer?.country ?? '',
      default_currency: manufacturer?.default_currency ?? 'INR',
      contact_person: manufacturer?.contact_person ?? '',
      phone: manufacturer?.phone ?? '',
      email: manufacturer?.email ?? '',
      website: manufacturer?.website ?? '',
      address: manufacturer?.address ?? '',
      is_active: manufacturer?.is_active ?? true,
    },
  })

  const onSubmit = async (values) => {
    try {
      if (isEdit) {
        await updateManufacturer({ id: manufacturer.id, ...values }).unwrap()
        toast.success('Manufacturer updated.')
      } else {
        await createManufacturer(values).unwrap()
        toast.success('Manufacturer created.')
      }
      onClose()
    } catch (err) {
      // 422 ke field errors form mein. Baaki errors ka toast axios interceptor de chuka hai.
      applyServerErrors(err?.data, setError)
    }
  }

  return (
    <Modal title={isEdit ? 'Edit manufacturer' : 'Add manufacturer'} onClose={onClose} locked={isSubmitting}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Name" registration={register('name')} error={errors.name} maxLength={150} />
          <FormField
            label="Short code"
            registration={register('short_code')}
            error={errors.short_code}
            filter="shortCode"
            maxLength={6}
            placeholder="e.g. OCUL (used in unit serial numbers)"
          />
          <FormField
            label="Country"
            registration={register('country')}
            error={errors.country}
            filter="name"
            maxLength={80}
          />
          <FormSelect
            label="Default currency"
            registration={register('default_currency')}
            error={errors.default_currency}
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
          />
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
          label="Website (optional)"
          registration={register('website')}
          error={errors.website}
          placeholder="https://example.com"
          maxLength={255}
        />
        <FormField
          label="Address (optional)"
          registration={register('address')}
          error={errors.address}
          maxLength={500}
        />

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