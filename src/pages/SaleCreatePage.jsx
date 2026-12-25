import { useEffect, useMemo, useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import useAddNew, { useDraft } from '../hooks/useAddNew'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import {
  useGetBatchStocksQuery,
  useGetDoctorOptionsQuery,
  useGetProductOptionsQuery,
} from '../../features/inventory/inventoryApi'
import { useCreateSaleMutation } from '../../features/sales/salesApi'
import InStockUnitPicker from '../componenets/inventory/InStockUnitPicker'
import { money } from '../lib/download'
import { numberRange } from '../lib/inputFilters'
import { AMC_CHOICES, amcMonthsOf, periodEnd, reminderLeadError, visitDatesError } from '../lib/sales'
import useReminderLead from '../hooks/useReminderLead'
import usePhonePicker, { customerContacts } from '../hooks/usePhonePicker'
import PhonePicker from '../componenets/ui/PhonePicker'
import ReminderLeadSelect from '../componenets/sales/ReminderLeadSelect'
import VisitDatesInput from '../componenets/sales/VisitDatesInput'

const WARRANTY_CHOICES = [3, 6, 9, 12]
const PRICE_FILTER = numberRange({ max: 99999999.99, decimals: 2 })
const today = () => new Date().toISOString().slice(0, 10)
const isMoney = (v) => /^\d+(\.\d{1,2})?$/.test(v ?? '')

// Error text inside a line (server or client)
const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

// A sale needs prices, so without prices.view there is no form at all (the backend returns 403 too).
export default function SaleCreatePage() {
  const { can } = usePermission()
  if (!can('prices.view')) {
    return (
      <div className="card p-6">
        <h1 className="page-title">New sale</h1>
        <p className="mt-2 text-sm text-slate-600">
          Making a sale needs the <span className="font-medium">See prices</span> access, because every line needs a price.
          Ask an administrator to give it from the Users page.
        </p>
        <Link to="/sales" className="mt-4 btn btn-secondary">Back to sales</Link>
      </div>
    )
  }
  return <SaleForm />
}

function SaleForm() {
  const navigate = useNavigate()

  // "+ Add new" hospital / doctor: the form is saved and comes back as it was, with the new one chosen
  const { draft, picked } = useDraft('sale-create')
  const [hospitalId, setHospitalId] = useState(draft?.hospitalId ?? '')
  // A new hospital has no doctor chosen yet
  const [doctorId, setDoctorId] = useState(picked?.field === 'hospitalId' ? '' : (draft?.doctorId ?? ''))
  const [invoiceDate, setInvoiceDate] = useState(draft?.invoiceDate ?? today())
  const [leadDays, setLeadDays] = useReminderLead(draft?.leadDays ?? null)
  const [notes, setNotes] = useState(draft?.notes ?? '')
  const [units, setUnits] = useState(draft?.units ?? []) // { unit, unit_price, warranty_choice, warranty_custom, amc_choice, amc_months (custom), amc_services, amc_visit_dates (null = spread evenly) }
  const [accessories, setAccessories] = useState(draft?.accessories ?? []) // { key, product_id, qty, unit_price }
  const [errors, setErrors] = useState({})
  const { newOption, onSelect } = useAddNew('sale-create', () => ({
    hospitalId,
    doctorId,
    invoiceDate,
    leadDays,
    notes,
    units,
    accessories,
  }))
  useFocusFirstError(errors)

  // with_phones: the hospital's / doctor's numbers for the bill on WhatsApp
  const { data: hospitals } = useGetHospitalOptionsQuery({ with_phones: 1 })
  const { data: doctors } = useGetDoctorOptionsQuery({ hospital_id: hospitalId, with_phones: 1 }, { skip: !hospitalId })
  const { data: productData } = useGetProductOptionsQuery({ is_active: true })
  const { data: stockData } = useGetBatchStocksQuery({ per_page: 100 })
  const [createSale, { isLoading }] = useCreateSaleMutation()

  const activeHospitals = (hospitals?.data ?? []).filter((h) => !h.label.endsWith('(inactive)'))

  // Bill numbers: follow the chosen hospital and doctor; numbers added by hand stay
  const picker = usePhonePicker([])
  const { chosen: phones, reset: resetPhones } = picker
  const hospital = (hospitals?.data ?? []).find((h) => String(h.value) === String(hospitalId))
  const doctor = (doctors?.data ?? []).find((d) => String(d.value) === String(doctorId))
  useEffect(() => resetPhones(customerContacts(hospital, doctor)), [hospital, doctor, resetPhones])
  const products = useMemo(() => Object.fromEntries((productData?.data ?? []).map((p) => [String(p.value), p])), [productData])
  const stock = useMemo(
    () => (stockData?.data ?? []).filter((s) => s.product.is_active).map((s) => ({ ...s, id: String(s.product.id) })),
    [stockData]
  )

  // ---- lines
  const addUnit = (unit) => {
    // Product default (0 = No warranty)
    const months = products[String(unit.product?.id)]?.default_warranty_months ?? 12
    const preset = months === 0 || WARRANTY_CHOICES.includes(months)
    setUnits((list) => [
      ...list,
      {
        unit,
        unit_price: '',
        warranty_choice: preset ? String(months) : 'custom',
        warranty_custom: preset ? '' : String(months),
        amc_choice: '',
        amc_months: '',
        amc_services: '',
        amc_visit_dates: null,
      },
    ])
    setErrors({})
  }
  const patchUnit = (i, patch) => setUnits((list) => list.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const patchAcc = (i, patch) => setAccessories((list) => list.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const warrantyOf = (l) => Number(l.warranty_choice === 'custom' ? l.warranty_custom : l.warranty_choice)

  // ---- totals (preview; the server makes the final GST split, CGST/SGST or IGST, from the hospital's state)
  const gstOf = (productId) => Number(products[String(productId)]?.gst_rate ?? 0)
  const lines = [
    ...units.map((l) => ({ amount: Number(l.unit_price) || 0, gst: gstOf(l.unit.product?.id) })),
    ...accessories.map((a) => ({ amount: (Number(a.qty) || 0) * (Number(a.unit_price) || 0), gst: gstOf(a.product_id) })),
  ]
  const taxable = lines.reduce((s, l) => s + l.amount, 0)
  const tax = lines.reduce((s, l) => s + Math.round(l.amount * l.gst) / 100, 0)

  // ---- validation
  const validate = () => {
    const e = {}
    if (!hospitalId) e.hospital_id = 'Select the hospital'
    if (!invoiceDate) e.invoice_date = 'Invoice date is required'
    else if (invoiceDate > today()) e.invoice_date = 'Invoice date cannot be in the future'
    const leadError = reminderLeadError(leadDays)
    if (leadError) e.reminder_lead_days = leadError
    if (units.length === 0 && accessories.length === 0) e.lines = 'Add at least one unit or accessory'
    units.forEach((l, i) => {
      if (!isMoney(l.unit_price)) e[`units.${i}.unit_price`] = 'Enter the price (max 2 decimals)'
      const w = warrantyOf(l)
      if (l.warranty_choice === 'custom' && (!Number.isInteger(w) || w < 1 || w > 120)) e[`units.${i}.warranty_months`] = 'Warranty must be 1 to 120 months'
      const amc = amcMonthsOf(l)
      const services = Number(l.amc_services || 0)
      if (l.amc_choice === 'custom' && (!Number.isInteger(amc) || amc < 1 || amc > 120)) e[`units.${i}.amc_months`] = 'AMC must be 1 to 120 months'
      if (!Number.isInteger(services) || services < 0 || services > 24) e[`units.${i}.amc_services`] = '0 to 24 services'
      else if (services > 0 && amc === 0) e[`units.${i}.amc_services`] = 'Set AMC months for the services'
      else if (services > 0 && amc > 0 && l.amc_visit_dates && invoiceDate) {
        // The AMC runs with the warranty: from the invoice date
        const msg = visitDatesError(l.amc_visit_dates, invoiceDate, periodEnd(invoiceDate, amc))
        if (msg) e[`units.${i}.amc_visit_dates`] = msg
      }
    })
    const seen = new Set()
    accessories.forEach((a, i) => {
      if (!a.product_id) e[`accessories.${i}.product_id`] = 'Select an accessory'
      else if (seen.has(a.product_id)) e[`accessories.${i}.product_id`] = 'This accessory is added twice'
      seen.add(a.product_id)
      const q = Number(a.qty)
      const onHand = stock.find((s) => s.id === a.product_id)?.qty_on_hand ?? 0
      if (!Number.isInteger(q) || q < 1) e[`accessories.${i}.qty`] = 'Enter 1 or more'
      else if (a.product_id && q > onHand) e[`accessories.${i}.qty`] = `Only ${onHand} in stock`
      if (!isMoney(a.unit_price)) e[`accessories.${i}.unit_price`] = 'Enter the price (max 2 decimals)'
    })
    if (phones.length > 5) e.phones = 'At most 5 numbers.'
    return e
  }

  const onSubmit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    // A typed number not added yet: the message shows under the number box and goes once it is added
    const pendingPhone = picker.check()
    if (pendingPhone) picker.setError(pendingPhone)
    if (Object.keys(e).length || pendingPhone) return

    const body = {
      hospital_id: Number(hospitalId),
      doctor_id: doctorId ? Number(doctorId) : null,
      invoice_date: invoiceDate,
      reminder_lead_days: Number(leadDays),
      notes: notes.trim() || null,
      units: units.map((l) => ({
        unit_id: l.unit.id,
        unit_price: l.unit_price,
        warranty_months: warrantyOf(l),
        amc_months: amcMonthsOf(l),
        amc_services: Number(l.amc_services || 0),
        // Only when the office changed the dates; otherwise the backend spaces them evenly
        ...(l.amc_visit_dates && Number(l.amc_services) > 0 && amcMonthsOf(l) > 0 ? { amc_visit_dates: l.amc_visit_dates } : {}),
      })),
      accessories: accessories.map((a) => ({ product_id: Number(a.product_id), qty: Number(a.qty), unit_price: a.unit_price })),
      phones,
    }

    try {
      const res = await createSale(body).unwrap()
      toast.success(
        `Sale saved. Invoice ${res.data.invoice?.number ?? ''} created. ` +
          (phones.length ? `Bill sent to ${phones.length} number${phones.length === 1 ? '' : 's'} on WhatsApp.` : 'The bill was not sent on WhatsApp.')
      )
      navigate(`/sales/${res.data.id}`)
    } catch (err) {
      if (err?.status === 422 && err.data?.errors) {
        setErrors(Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [k, v[0]])))
        toast.error('Please check the form.')
      } else if (err?.status === 403) {
        toast.error(err.data?.message ?? 'You cannot make sales.')
      }
    }
  }

  // Errors that do not show under a field (e.g. company state missing, not enough stock)
  const shown = /^(hospital_id|doctor_id|invoice_date|reminder_lead_days|reminder_lead_months|notes|lines|units\.\d+\.|accessories\.\d+\.|phones)/
  const general = Object.entries(errors).filter(([k]) => !shown.test(k))
  const phoneError = errors.phones ?? Object.entries(errors).find(([k]) => k.startsWith('phones.'))?.[1]

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">New sale</h1>
        <Link to="/sales" className="btn btn-secondary">Cancel</Link>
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
            <select
              value={hospitalId}
              onChange={onSelect('hospital', 'hospitalId', (v) => (setHospitalId(v), setDoctorId('')))}
              className={`input ${errors.hospital_id ? 'input-error' : ''}`}
            >
              {newOption('hospital')}
              <option value="">Select hospital</option>
              {activeHospitals.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
            </select>
            <Err msg={errors.hospital_id} />
          </div>
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Doctor (optional)</label>
            <select value={doctorId} onChange={onSelect('doctor', 'doctorId', setDoctorId, () => ({ hospital_ids: [Number(hospitalId)] }))} disabled={!hospitalId} className={`input ${errors.doctor_id ? 'input-error' : ''}`}>
              {newOption('doctor')}
              <option value="">{hospitalId ? 'No doctor' : 'Select a hospital first'}</option>
              {(doctors?.data ?? []).map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
            <Err msg={errors.doctor_id} />
          </div>
          <div>
            <label className="label mb-1.5 block">Invoice date</label>
            <input type="date" max={today()} value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className={`input ${errors.invoice_date ? 'input-error' : ''}`} />
            <Err msg={errors.invoice_date} />
          </div>
          <ReminderLeadSelect value={leadDays} onChange={setLeadDays} error={errors.reminder_lead_days} />
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Notes (optional)</label>
            <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className="input" />
          </div>
        </div>

        {/* ---- Units */}
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
            <h2 className="font-semibold">Machines ({units.length})</h2>
            <span className="text-xs text-slate-500">Only our own units that are in stock. Saving reserves them until delivery.</span>
          </div>

          {units.length > 0 && (
            <div className="divide-y">
              {units.map((l, i) => (
                <div key={l.unit.id} className="grid gap-3 p-5 md:grid-cols-12">
                  <div className="md:col-span-3">
                    <div className="font-mono text-sm font-medium">{l.unit.serial_no}</div>
                    <div className="text-sm text-slate-600">{l.unit.product?.name}</div>
                    <div className="text-xs text-slate-500">Mfr serial {l.unit.mfr_serial_no ?? '-'} · GST {gstOf(l.unit.product?.id)}%</div>
                    <Err msg={errors[`units.${i}.unit_id`]} />
                  </div>
                  <div className="md:col-span-2">
                    <label className="label mb-1.5 block">Price (₹, before GST)</label>
                    <input
                      inputMode="decimal"
                      value={l.unit_price}
                      onChange={(e) => patchUnit(i, { unit_price: PRICE_FILTER.fn(e.target.value) })}
                      className={`input ${errors[`units.${i}.unit_price`] ? 'input-error' : ''}`}
                    />
                    <Err msg={errors[`units.${i}.unit_price`]} />
                  </div>
                  <div className="md:col-span-3">
                    <label className="label mb-1.5 block">Warranty</label>
                    <div className="flex gap-2">
                      <select value={l.warranty_choice} onChange={(e) => patchUnit(i, { warranty_choice: e.target.value })} className="input">
                        <option value="0">No warranty</option>
                        {WARRANTY_CHOICES.map((m) => <option key={m} value={m}>{m} months</option>)}
                        <option value="custom">Custom</option>
                      </select>
                      {l.warranty_choice === 'custom' && (
                        <input
                          inputMode="numeric"
                          placeholder="Months"
                          value={l.warranty_custom}
                          onChange={(e) => patchUnit(i, { warranty_custom: e.target.value.replace(/\D/g, '').slice(0, 3) })}
                          className="input w-24"
                        />
                      )}
                    </div>
                    <Err msg={errors[`units.${i}.warranty_months`]} />
                  </div>
                  <div className="md:col-span-2">
                    <label className="label mb-1.5 block">AMC</label>
                    <div className="flex gap-2">
                      <select value={l.amc_choice} onChange={(e) => patchUnit(i, { amc_choice: e.target.value, amc_visit_dates: null, ...(e.target.value ? {} : { amc_services: '' }) })} className={`input ${errors[`units.${i}.amc_months`] ? 'input-error' : ''}`}>
                        <option value="">No AMC</option>
                        {AMC_CHOICES.map((m) => <option key={m} value={m}>{m} months</option>)}
                        <option value="custom">Custom</option>
                      </select>
                      {l.amc_choice === 'custom' && (
                        <input inputMode="numeric" placeholder="Months" value={l.amc_months} onChange={(e) => patchUnit(i, { amc_months: e.target.value.replace(/\D/g, '').slice(0, 3), amc_visit_dates: null })} className="input w-20" />
                      )}
                    </div>
                    <Err msg={errors[`units.${i}.amc_months`]} />
                  </div>
                  <div className="flex items-start gap-2 md:col-span-2">
                    <div className="flex-1">
                      <label className="label mb-1.5 block">AMC services (no. of visits)</label>
                      <input
                        inputMode="numeric"
                        disabled={!l.amc_choice}
                        placeholder={l.amc_choice ? 'e.g. 2' : 'Choose AMC'}
                        value={l.amc_services}
                        onChange={(e) => patchUnit(i, { amc_services: e.target.value.replace(/\D/g, '').slice(0, 2), amc_visit_dates: null })}
                        className={`input ${errors[`units.${i}.amc_services`] ? 'input-error' : ''}`}
                      />
                      <Err msg={errors[`units.${i}.amc_services`]} />
                    </div>
                    <button type="button" onClick={() => setUnits((list) => list.filter((_, j) => j !== i))} className="btn btn-secondary btn-sm mt-7" aria-label="Remove unit">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  {amcMonthsOf(l) > 0 && invoiceDate && (
                    <div className="md:col-span-12">
                      <p className="mb-2 text-xs text-slate-500">
                        The AMC runs alongside the warranty, from the invoice date.
                      </p>
                      <VisitDatesInput
                        from={invoiceDate}
                        to={periodEnd(invoiceDate, amcMonthsOf(l))}
                        count={Number(l.amc_services || 0)}
                        value={l.amc_visit_dates}
                        onChange={(d) => patchUnit(i, { amc_visit_dates: d })}
                        error={errors[`units.${i}.amc_visit_dates`]}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <InStockUnitPicker selectedIds={units.map((u) => u.unit.id)} onAdd={addUnit} disabled={units.length >= 100} />
        </div>

        {/* ---- Accessories */}
        <div className="card">
          <div className="flex items-center justify-between border-b px-5 py-3">
            <h2 className="font-semibold">Accessories ({accessories.length})</h2>
            <span className="text-xs text-slate-500">Taken out of stock when the sale is saved.</span>
          </div>
          <div className="divide-y">
            {accessories.map((a, i) => {
              const onHand = stock.find((s) => s.id === a.product_id)?.qty_on_hand
              return (
                <div key={a.key} className="grid gap-3 p-5 md:grid-cols-12">
                  <div className="md:col-span-5">
                    <label className="label mb-1.5 block">Accessory</label>
                    <select value={a.product_id} onChange={(e) => patchAcc(i, { product_id: e.target.value })} className={`input ${errors[`accessories.${i}.product_id`] ? 'input-error' : ''}`}>
                      <option value="">Select accessory</option>
                      {stock.map((s) => (
                        <option key={s.id} value={s.id} disabled={s.qty_on_hand < 1}>
                          {s.product.name} — {s.qty_on_hand} in stock
                        </option>
                      ))}
                    </select>
                    <Err msg={errors[`accessories.${i}.product_id`]} />
                  </div>
                  <div className="md:col-span-2">
                    <label className="label mb-1.5 block">Qty {onHand !== undefined && <span className="text-slate-400">/ {onHand}</span>}</label>
                    <input inputMode="numeric" value={a.qty} onChange={(e) => patchAcc(i, { qty: e.target.value.replace(/\D/g, '').slice(0, 6) })} className={`input ${errors[`accessories.${i}.qty`] ? 'input-error' : ''}`} />
                    <Err msg={errors[`accessories.${i}.qty`]} />
                  </div>
                  <div className="md:col-span-2">
                    <label className="label mb-1.5 block">Unit price (₹)</label>
                    <input inputMode="decimal" value={a.unit_price} onChange={(e) => patchAcc(i, { unit_price: PRICE_FILTER.fn(e.target.value) })} className={`input ${errors[`accessories.${i}.unit_price`] ? 'input-error' : ''}`} />
                    <Err msg={errors[`accessories.${i}.unit_price`]} />
                  </div>
                  <div className="flex items-end justify-between gap-2 md:col-span-3">
                    <div className="pb-2 text-sm text-slate-600">{money((Number(a.qty) || 0) * (Number(a.unit_price) || 0))}</div>
                    <button type="button" onClick={() => setAccessories((list) => list.filter((_, j) => j !== i))} className="btn btn-secondary btn-sm" aria-label="Remove accessory">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="border-t px-5 py-3">
            <button
              type="button"
              onClick={() => setAccessories((list) => [...list, { key: crypto.randomUUID(), product_id: '', qty: '1', unit_price: '' }])}
              disabled={accessories.length >= 50 || stock.length === 0}
              className="btn btn-secondary btn-sm"
            >
              <Plus size={14} /> Add accessory
            </button>
          </div>
        </div>

        <div className="card p-5">
          {hospitalId ? (
            <>
              <PhonePicker
                picker={picker}
                id="sale-bill-extra"
                legend="Send the bill on WhatsApp to"
                emptyText="No mobile number saved for this hospital or doctor. Add one below, or leave it empty to send nothing."
              />
              {phoneError && <p className="mt-1 text-sm text-red-600">{phoneError}</p>}
              <p className="mt-2 text-xs text-slate-500">Untick a number to skip it. With no number ticked, the bill is not sent.</p>
            </>
          ) : (
            <p className="text-sm text-slate-500">Select the hospital to choose who gets the bill on WhatsApp.</p>
          )}
        </div>

        <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="text-sm">
            {errors.lines && <p className="mb-1 text-red-600">{errors.lines}</p>}
            <p>Taxable: <span className="font-semibold">{money(taxable)}</span></p>
            <p>GST (approx.): <span className="font-semibold">{money(tax)}</span></p>
            <p className="text-base">Total: <span className="font-semibold">{money(taxable + tax)}</span></p>
            <p className="mt-1 text-xs text-slate-500">CGST + SGST for the same state as the company, otherwise IGST. The invoice shows the exact split.</p>
          </div>
          <button type="submit" disabled={isLoading} className="btn btn-primary">
            {isLoading ? 'Saving...' : 'Save sale and create invoice'}
          </button>
        </div>
      </form>
    </div>
  )
}
