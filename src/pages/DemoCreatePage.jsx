import { useMemo, useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import useAddNew, { useDraft } from '../hooks/useAddNew'
import { Link, useNavigate } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import StockAccessoryPicker from '../componenets/inventory/StockAccessoryPicker'
import { checkStockAccessories, stockAccessoriesBody } from '../lib/accessories'

import usePermission from '../hooks/usePermission'
import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import { useGetDoctorOptionsQuery, useGetProductOptionsQuery } from '../../features/inventory/inventoryApi'
import { useCreateDemoMutation, useGetDemoDefaultsQuery } from '../../features/demos/demosApi'
import InStockUnitPicker from '../componenets/inventory/InStockUnitPicker'
import { formatDate, money } from '../lib/download'
import { addDays } from '../lib/demos'
import { numberRange } from '../lib/inputFilters'
import { hasPrice, isOptionalMoney, OPTIONAL_PRICE_ERROR, priceOrNull } from '../lib/price'
import SearchSelect from '../componenets/ui/SearchSelect'

const PRICE_FILTER = numberRange({ max: 99999999.99, decimals: 2 })
const today = () => new Date().toISOString().slice(0, 10)
const digits = (v, n) => v.replace(/\D/g, '').slice(0, n)
const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

// The proforma has prices, so creating a demo needs prices.view (the backend returns 403 too).
// A price may be left empty when it is not known yet: the proforma waits for "Add prices" on the demo.
export default function DemoCreatePage() {
  const { can } = usePermission()
  const { data: defaults, isLoading } = useGetDemoDefaultsQuery()

  if (!can('prices.view')) {
    return (
      <div className="card p-6">
        <h1 className="page-title">New demo</h1>
        <p className="mt-2 text-sm text-slate-600">
          Making a demo needs the <span className="font-medium">See prices</span> access, because the proforma invoice carries the price of
          each unit. Ask an administrator to give it from the Users page.
        </p>
        <Link to="/demos" className="mt-4 btn btn-secondary">Back to demos</Link>
      </div>
    )
  }
  if (isLoading || !defaults) return <p className="text-slate-500">Loading...</p>

  return <DemoForm defaults={defaults.data} />
}

function DemoForm({ defaults }) {
  const navigate = useNavigate()
  const presets = defaults.duration_presets ?? [7, 10, 15]
  const startPreset = presets.includes(defaults.duration_days)

  // "+ Add new" hospital / doctor: the form is saved and comes back as it was, with the new one chosen
  const { draft, picked } = useDraft('demo-create')

  const [hospitalId, setHospitalId] = useState(draft?.hospitalId ?? '')
  // A new hospital has no doctor chosen yet
  const [doctorId, setDoctorId] = useState(picked?.field === 'hospitalId' ? '' : (draft?.doctorId ?? ''))
  const [startDate, setStartDate] = useState(draft?.startDate ?? today())
  const [durationChoice, setDurationChoice] = useState(draft?.durationChoice ?? (startPreset ? String(defaults.duration_days) : 'custom'))
  const [customDays, setCustomDays] = useState(draft?.customDays ?? (startPreset ? '' : String(defaults.duration_days)))
  const [remindBefore, setRemindBefore] = useState(draft?.remindBefore ?? String(defaults.reminder_days_before))
  const [remindAfter, setRemindAfter] = useState(draft?.remindAfter ?? String(defaults.overdue_after_days ?? 1))
  const [repeatDays, setRepeatDays] = useState(draft?.repeatDays ?? String(defaults.overdue_repeat_days))
  const [notes, setNotes] = useState(draft?.notes ?? '')
  const [units, setUnits] = useState(draft?.units ?? []) // { unit, unit_price }
  const [accessories, setAccessories] = useState(draft?.accessories ?? []) // { key, product_id, qty }
  const [errors, setErrors] = useState({})
  const { newOption, onSelect } = useAddNew('demo-create', () => ({
    hospitalId,
    doctorId,
    startDate,
    durationChoice,
    customDays,
    remindBefore,
    remindAfter,
    repeatDays,
    notes,
    units,
    accessories,
  }))
  useFocusFirstError(errors)

  const { data: hospitals } = useGetHospitalOptionsQuery()
  const { data: doctors } = useGetDoctorOptionsQuery({ hospital_id: hospitalId }, { skip: !hospitalId })
  const { data: productData } = useGetProductOptionsQuery({ is_active: true })
  const [createDemo, { isLoading }] = useCreateDemoMutation()

  const activeHospitals = (hospitals?.data ?? []).filter((h) => !h.label.endsWith('(inactive)'))
  const products = useMemo(() => Object.fromEntries((productData?.data ?? []).map((p) => [String(p.value), p])), [productData])
  const gstOf = (unit) => Number(products[String(unit.product?.id)]?.gst_rate ?? 0)

  const days = Number(durationChoice === 'custom' ? customDays : durationChoice)
  const endDate = addDays(startDate, days)
  // Accessories: price x qty, each at its own GST rate
  const accValue = (a) => (Number(a.unit_price) || 0) * (Number(a.qty) || 0)
  const accGst = (a) => Number(products[String(a.product_id)]?.gst_rate ?? 0)
  const taxable = units.reduce((s, l) => s + (Number(l.unit_price) || 0), 0) + accessories.reduce((s, a) => s + accValue(a), 0)
  const pricesPending = units.some((l) => !hasPrice(l.unit_price)) || accessories.some((a) => !hasPrice(a.unit_price))
  const tax =
    units.reduce((s, l) => s + Math.round((Number(l.unit_price) || 0) * gstOf(l.unit)) / 100, 0) +
    accessories.reduce((s, a) => s + Math.round(accValue(a) * accGst(a)) / 100, 0)

  const validate = () => {
    const e = {}
    if (!hospitalId) e.hospital_id = 'Select the hospital'
    if (!startDate) e.start_date = 'Start date is required'
    if (!Number.isInteger(days) || days < 1 || days > 365) e.duration_days = 'Duration must be 1 to 365 days'
    const before = Number(remindBefore)
    if (remindBefore === '' || !Number.isInteger(before) || before > 30) e.reminder_days_before = '0 to 30 days'
    else if (Number.isInteger(days) && before >= days) e.reminder_days_before = 'Must be less than the demo duration'
    const after = Number(remindAfter)
    if (!Number.isInteger(after) || after < 1 || after > 30) e.overdue_after_days = '1 to 30 days'
    const repeat = Number(repeatDays)
    if (!Number.isInteger(repeat) || repeat < 1 || repeat > 30) e.overdue_repeat_days = '1 to 30 days'
    if (units.length === 0) e.units = 'Add at least one unit'
    units.forEach((l, i) => {
      if (!isOptionalMoney(l.unit_price)) e[`units.${i}.unit_price`] = OPTIONAL_PRICE_ERROR
    })
    Object.assign(e, checkStockAccessories(accessories, 'accessories', true))
    return e
  }

  const onSubmit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return

    try {
      const res = await createDemo({
        hospital_id: Number(hospitalId),
        doctor_id: doctorId ? Number(doctorId) : null,
        start_date: startDate,
        duration_days: days,
        reminder_days_before: Number(remindBefore),
        overdue_after_days: Number(remindAfter),
        overdue_repeat_days: Number(repeatDays),
        notes: notes.trim() || null,
        units: units.map((l) => ({ unit_id: l.unit.id, unit_price: priceOrNull(l.unit_price) })),
        accessories: stockAccessoriesBody(accessories, true),
      }).unwrap()
      toast.success(
        res.data.proforma
          ? `Demo saved. Proforma ${res.data.proforma.number} created.`
          : 'Demo saved. Add the prices on the demo to make the proforma.',
        { duration: res.data.proforma ? 4000 : 6000 }
      )
      navigate(`/demos/${res.data.id}`)
    } catch (err) {
      if (err?.status === 422 && err.data?.errors) {
        setErrors(Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [k, v[0]])))
        toast.error('Please check the form.')
      } else if (err?.status === 403) {
        toast.error(err.data?.message ?? 'You cannot make demos.')
      }
    }
  }

  const shown = /^(hospital_id|doctor_id|start_date|duration_days|reminder_days_before|overdue_after_days|overdue_repeat_days|notes|units|accessories)/
  const general = Object.entries(errors).filter(([k]) => !shown.test(k))

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">New demo</h1>
        <Link to="/demos" className="btn btn-secondary">Cancel</Link>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {general.length > 0 && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {general.map(([k, m]) => <p key={k}>{m}</p>)}
          </div>
        )}

        <div className="card grid gap-4 p-5 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Hospital</label>
            <SearchSelect value={hospitalId} onChange={onSelect('hospital', 'hospitalId', (v) => (setHospitalId(v), setDoctorId('')))} className={`input ${errors.hospital_id ? 'input-error' : ''}`}>
              {newOption('hospital')}
              <option value="">Select hospital</option>
              {activeHospitals.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
            </SearchSelect>
            <Err msg={errors.hospital_id} />
          </div>
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Doctor (optional)</label>
            <SearchSelect value={doctorId} onChange={onSelect('doctor', 'doctorId', setDoctorId, () => ({ hospital_ids: [Number(hospitalId)] }))} disabled={!hospitalId} className={`input ${errors.doctor_id ? 'input-error' : ''}`}>
              {newOption('doctor')}
              <option value="">{hospitalId ? 'No doctor' : 'Select a hospital first'}</option>
              {(doctors?.data ?? []).map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </SearchSelect>
            <Err msg={errors.doctor_id} />
          </div>

          <div>
            <label className="label mb-1.5 block">Start date</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={`input ${errors.start_date ? 'input-error' : ''}`} />
            <Err msg={errors.start_date} />
          </div>
          <div>
            <label className="label mb-1.5 block">Duration</label>
            <div className="flex gap-2">
              <SearchSelect value={durationChoice} onChange={(e) => setDurationChoice(e.target.value)} className="input">
                {presets.map((d) => <option key={d} value={d}>{d} days</option>)}
                <option value="custom">Custom</option>
              </SearchSelect>
              {durationChoice === 'custom' && (
                <input inputMode="numeric" placeholder="Days" value={customDays} onChange={(e) => setCustomDays(digits(e.target.value, 3))} className="input w-24" />
              )}
            </div>
            <Err msg={errors.duration_days} />
          </div>
          <div>
            <span className="label mb-1.5 block">Ends on (due back)</span>
            <div className="input flex items-center bg-slate-50 font-medium text-slate-700">
              {endDate ? formatDate(endDate) : '-'}
            </div>
          </div>
          <div>
            <label className="label mb-1.5 block">Notes (optional)</label>
            <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className="input" />
          </div>
        </div>

        <div className="card grid gap-4 p-5 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <h2 className="font-semibold">Reminders</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              They go to the hospital and to our team: once before the end, then after the end, and again every few days until every
              unit is back. The numbers below come from Settings; change them for this demo if needed.
            </p>
          </div>
          <div>
            <label className="label mb-1.5 block">Remind before end (days)</label>
            <input inputMode="numeric" value={remindBefore} onChange={(e) => setRemindBefore(digits(e.target.value, 2))} className={`input ${errors.reminder_days_before ? 'input-error' : ''}`} />
            <Err msg={errors.reminder_days_before} />
          </div>
          <div>
            <label className="label mb-1.5 block">Remind after end (days)</label>
            <input inputMode="numeric" value={remindAfter} onChange={(e) => setRemindAfter(digits(e.target.value, 2))} className={`input ${errors.overdue_after_days ? 'input-error' : ''}`} />
            <Err msg={errors.overdue_after_days} />
          </div>
          <div>
            <label className="label mb-1.5 block">If still not back, repeat every (days)</label>
            <input inputMode="numeric" value={repeatDays} onChange={(e) => setRepeatDays(digits(e.target.value, 2))} className={`input ${errors.overdue_repeat_days ? 'input-error' : ''}`} />
            <Err msg={errors.overdue_repeat_days} />
          </div>
        </div>

        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
            <h2 className="font-semibold">Units ({units.length})</h2>
            <span className="text-xs text-slate-500">The price is the proforma price, used if the hospital buys. Leave it empty if not known yet.</span>
          </div>
          {units.length > 0 && (
            <div className="divide-y">
              {units.map((l, i) => (
                <div key={l.unit.id} className="grid items-start gap-3 p-5 md:grid-cols-12">
                  <div className="md:col-span-6">
                    <div className="font-mono text-sm font-medium">{l.unit.serial_no}</div>
                    <div className="text-sm text-slate-600">{l.unit.product?.name}</div>
                    <div className="text-xs text-slate-500">GST {gstOf(l.unit)}%</div>
                    <Err msg={errors[`units.${i}.unit_id`]} />
                  </div>
                  <div className="md:col-span-4">
                    <label className="label mb-1.5 block">Proforma price (₹, before GST)</label>
                    <input
                      inputMode="decimal"
                      placeholder="Not known yet"
                      value={l.unit_price}
                      onChange={(e) => setUnits((list) => list.map((x, j) => (j === i ? { ...x, unit_price: PRICE_FILTER.fn(e.target.value) } : x)))}
                      className={`input ${errors[`units.${i}.unit_price`] ? 'input-error' : ''}`}
                    />
                    <Err msg={errors[`units.${i}.unit_price`]} />
                  </div>
                  <div className="flex justify-end md:col-span-2">
                    <button type="button" onClick={() => setUnits((list) => list.filter((_, j) => j !== i))} className="btn btn-secondary btn-sm mt-7" aria-label="Remove unit">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <InStockUnitPicker
            selectedIds={units.map((l) => l.unit.id)}
            onAdd={(unit) => (setUnits((list) => [...list, { unit, unit_price: '' }]), setErrors({}))}
            disabled={units.length >= 50}
          />
          <div className="border-t p-5">
            <StockAccessoryPicker
              value={accessories}
              onChange={(v) => (setAccessories(v), setErrors({}))}
              errors={errors}
              withPrice
              hint="Taken out of stock on save and put on the proforma; counted back when they return."
            />
          </div>
        </div>

        <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="text-sm">
            {errors.units && <p className="mb-1 text-red-600">{errors.units}</p>}
            <p>Proforma value: <span className="font-semibold">{money(taxable)}</span> + GST approx. {money(tax)}</p>
            <p className="text-base">Total: <span className="font-semibold">{money(taxable + tax)}</span></p>
            {pricesPending && (
              <p className="mt-2 max-w-md rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Some prices are empty. The demo is saved and can go out; the proforma is made when you add the prices on the
                demo page.
              </p>
            )}
          </div>
          <button type="submit" disabled={isLoading} className="btn btn-primary">
            {isLoading ? 'Saving...' : pricesPending ? 'Save demo (prices later)' : 'Save demo and create proforma'}
          </button>
        </div>
      </form>
    </div>
  )
}
