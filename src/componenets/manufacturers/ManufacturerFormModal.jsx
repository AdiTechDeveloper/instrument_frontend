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
  optionalString,
  optionalEmail,
  intlPhoneField,
  urlField,
} from '../../lib/validators'
import { phoneDigits } from '../../lib/inputFilters'
import { applyServerErrors } from '../../lib/formErrors'
import {
  useCreateManufacturerMutation,
  useUpdateManufacturerMutation,
} from '../../../features/manufacturers/manufacturersApi'
import { useGetCountriesQuery } from '../../../features/gst/gstApi'

// Short code ab app khud naam se banati hai (jaise Oculus -> OCUL) aur woh kabhi nahi badalta,
// kyunki har machine ka serial usi se shuru hota hai. Currency ab nahi poochte.
const schema = z.object({
  name: requiredString('Name', 150),
  country: z.string().min(1, 'Choose the country'),
  contact_person: optionalString('Contact person', 150),
  phone: intlPhoneField(),
  email: optionalEmail(150),
  website: urlField(255),
  address: optionalString('Address', 500),
  is_active: z.boolean(),
})

export default function ManufacturerFormModal({ manufacturer, onClose }) {
  const isEdit = Boolean(manufacturer)

  const { data: countries } = useGetCountriesQuery()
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
      country: manufacturer?.country ?? 'India',
      contact_person: manufacturer?.contact_person ?? '',
      phone: phoneDigits(manufacturer?.phone, 15),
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
        const res = await createManufacturer(values).unwrap()
        toast.success(`Manufacturer created. Short code: ${res.data.short_code}`)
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
          <FormSelect
            label="Country"
            registration={register('country')}
            error={errors.country}
            options={[
              { value: '', label: countries ? 'Choose country' : 'Loading...' },
              // Purana naam list mein na ho (jaise pehle typed "USA"), tab bhi dikhe taaki edit mein chuna ja sake
              ...(manufacturer?.country && !(countries?.data ?? []).some((c) => c.value === manufacturer.country)
                ? [{ value: manufacturer.country, label: manufacturer.country }]
                : []),
              ...(countries?.data ?? []),
            ]}
          />
          <div>
            <p className="mb-1 block text-sm font-medium">Short code</p>
            <div className="input bg-slate-50 font-mono text-slate-600">
              {isEdit ? manufacturer.short_code : 'Made automatically from the name'}
            </div>
            <p className="mt-1 text-xs text-slate-500">Starts every machine's serial (e.g. OCUL-2612-00001). It never changes.</p>
          </div>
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
            filter="intlPhone"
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