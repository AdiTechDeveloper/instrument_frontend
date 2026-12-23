import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import usePermission from '../hooks/usePermission'
import { useGetSettingsQuery, useUpdateSettingsMutation } from '../../features/settings/settingsApi'
import { useGetGstStatesQuery } from '../../features/gst/gstApi'
import FormField from '../componenets/ui/FormField'
import FormSelect from '../componenets/ui/FormSelect'
import FormTextarea from '../componenets/ui/FormTextarea'
import { requiredString, tenDigitPhoneField } from '../lib/validators'
import { applyServerErrors } from '../lib/formErrors'
import { phoneDigits, numberRange } from '../lib/inputFilters'

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
const PREFIXES = ['invoice_prefix', 'proforma_prefix', 'challan_prefix', 'repair_prefix']

// Numbers are strings in the form and become Number when sent
const intField = (label, min, max) =>
  z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max, `${label} must be ${min} to ${max}`)
    .transform(Number)

const prefixField = z.string().trim().regex(/^[A-Z0-9]{1,10}$/, 'Use 1 to 10 capital letters or digits')

const schema = z
  .object({
    company_name: requiredString('Company name', 200),
    address: requiredString('Address', 500),
    state_code: z.string().min(1, 'State is required'),
    gstin: z
      .string()
      .trim()
      .refine((v) => v === '' || GSTIN_RE.test(v), 'Enter a valid 15-character GSTIN')
      .transform((v) => (v === '' ? null : v)),
    phone: tenDigitPhoneField(),
    invoice_prefix: prefixField,
    proforma_prefix: prefixField,
    challan_prefix: prefixField,
    repair_prefix: prefixField,
    demo_default_days: intField('Demo days', 1, 365),
    demo_reminder_days_before: intField('Days before', 0, 30),
    demo_reminder_days_after: intField('Days after', 1, 30),
    reminder_repeat_every_days: intField('Repeat days', 1, 30),
    warranty_reminder_lead_days: intField('Days before', 1, 365),
  })
  .superRefine((v, ctx) => {
    if (v.gstin && v.state_code && v.gstin.slice(0, 2) !== v.state_code) {
      ctx.addIssue({ code: 'custom', path: ['gstin'], message: 'First 2 digits of GSTIN must match the state' })
    }
    // Two document types with the same prefix would clash in numbering
    PREFIXES.forEach((f) => {
      if (PREFIXES.some((o) => o !== f && v[o] === v[f])) {
        ctx.addIssue({ code: 'custom', path: [f], message: 'Each document type needs its own prefix' })
      }
    })
  })

// Outer component: waits until the settings and states have loaded
export default function SettingsPage() {
  const settings = useGetSettingsQuery()
  const states = useGetGstStatesQuery()

  if (settings.isLoading || states.isLoading) return <p className="text-sm text-gray-500">Loading...</p>
  if (settings.isError || states.isError) {
    return (
      <div className="text-sm">
        <p className="text-red-600">Could not load settings.</p>
        <button
          onClick={() => {
            settings.refetch()
            states.refetch()
          }}
          className="mt-2 btn btn-secondary btn-sm"
        >
          Retry
        </button>
      </div>
    )
  }

  return <SettingsForm settings={settings.data.data} stateOptions={states.data?.data ?? []} />
}

function SettingsForm({ settings, stateOptions }) {
  const { can } = usePermission()
  const readOnly = !can('settings.update')
  const [updateSettings] = useUpdateSettingsMutation()

  const str = (v) => (v === null || v === undefined ? '' : String(v))

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      company_name: str(settings.company_name),
      address: str(settings.address),
      state_code: str(settings.state_code),
      gstin: str(settings.gstin),
      phone: phoneDigits(settings.phone),
      invoice_prefix: str(settings.invoice_prefix),
      proforma_prefix: str(settings.proforma_prefix),
      challan_prefix: str(settings.challan_prefix),
      repair_prefix: str(settings.repair_prefix),
      demo_default_days: str(settings.demo_default_days),
      demo_reminder_days_before: str(settings.demo_reminder_days_before),
      demo_reminder_days_after: str(settings.demo_reminder_days_after ?? 1),
      reminder_repeat_every_days: str(settings.reminder_repeat_every_days),
      warranty_reminder_lead_days: str(settings.warranty_reminder_lead_days ?? 30),
    },
  })

  const onSubmit = async (values) => {
    try {
      const res = await updateSettings(values).unwrap()
      toast.success('Settings saved.')
      // Make the saved values the new "clean" state (isDirty false)
      const s = res.data
      reset(Object.fromEntries(Object.keys(values).map((k) => [k, str(s[k])])))
    } catch (err) {
      applyServerErrors(err?.data, setError)
    }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 page-title">Settings</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <fieldset disabled={readOnly || isSubmitting} className="space-y-6">
          <section className="card space-y-4 p-6">
            <div>
              <h2 className="font-semibold">Company</h2>
              <p className="text-xs text-slate-500">These details are printed on invoices, challans and proformas.</p>
            </div>
            <FormField
              label="Company name"
              registration={register('company_name')}
              error={errors.company_name}
              maxLength={200}
            />
            <FormTextarea label="Address" registration={register('address')} error={errors.address} maxLength={500} />
            <div className="grid gap-4 sm:grid-cols-3">
              <FormSelect
                label="State"
                registration={register('state_code')}
                error={errors.state_code}
                options={[{ value: '', label: 'Select state' }, ...stateOptions]}
              />
              <FormField
                label="GSTIN (optional)"
                registration={register('gstin')}
                error={errors.gstin}
                filter="gstin"
                maxLength={15}
              />
              <FormField
                label="Phone (optional)"
                registration={register('phone')}
                error={errors.phone}
                filter="phone"
              />
            </div>
          </section>

          <section className="card space-y-4 p-6">
            <div>
              <h2 className="font-semibold">Document number prefixes</h2>
              <p className="text-xs text-slate-500">Like INV-2026-0001. Each document needs its own prefix.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-4">
              <FormField label="Tax invoice" registration={register('invoice_prefix')} error={errors.invoice_prefix} filter="prefix" maxLength={10} />
              <FormField label="Proforma" registration={register('proforma_prefix')} error={errors.proforma_prefix} filter="prefix" maxLength={10} />
              <FormField label="Delivery challan" registration={register('challan_prefix')} error={errors.challan_prefix} filter="prefix" maxLength={10} />
              <FormField label="Repair" registration={register('repair_prefix')} error={errors.repair_prefix} filter="prefix" maxLength={10} />
            </div>
          </section>

          <section className="card space-y-4 p-6">
            <div>
              <h2 className="font-semibold">Demo and reminders</h2>
              <p className="text-xs text-slate-500">
                These are defaults. They can be changed on each demo or sale. The hospital gets the warranty expiry message
                (WhatsApp) only once (the AMC message instead when there is an AMC); "Repeat" does not apply to it.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Default demo duration (days)"
                registration={register('demo_default_days')}
                error={errors.demo_default_days}
                filter={numberRange({ max: 365 })}
              />
              <FormField
                label="Demo reminder: days before end"
                registration={register('demo_reminder_days_before')}
                error={errors.demo_reminder_days_before}
                filter={numberRange({ max: 30 })}
              />
              <FormField
                label="Demo reminder: days after end"
                registration={register('demo_reminder_days_after')}
                error={errors.demo_reminder_days_after}
                filter={numberRange({ max: 30 })}
              />
              <FormField
                label="Repeat reminder every (days)"
                registration={register('reminder_repeat_every_days')}
                error={errors.reminder_repeat_every_days}
                filter={numberRange({ max: 30 })}
              />
              <FormField
                label="Warranty / AMC reminder: days before expiry (default)"
                registration={register('warranty_reminder_lead_days')}
                error={errors.warranty_reminder_lead_days}
                filter={numberRange({ max: 365 })}
              />
            </div>
          </section>
        </fieldset>

        {readOnly ? (
          <p className="text-sm text-slate-500">You can view these settings but not change them.</p>
        ) : (
          <div className="flex justify-end">
            <button type="submit" disabled={isSubmitting || !isDirty} className="btn btn-primary">
              {isSubmitting ? 'Saving...' : 'Save settings'}
            </button>
          </div>
        )}
      </form>
    </div>
  )
}
