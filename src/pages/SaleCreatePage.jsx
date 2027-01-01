import { useMemo, useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import useAddNew, { useDraft } from '../hooks/useAddNew'
import { Link, useNavigate } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import { useGetDoctorOptionsQuery, useGetProductOptionsQuery } from '../../features/inventory/inventoryApi'
import { useCreateSaleMutation } from '../../features/sales/salesApi'
import { useCreateBuybackMutation, useCreateDirectBuybackMutation } from '../../features/inventory/inventoryApi'
import DirectOldMachines from '../componenets/sales/DirectOldMachines'
import { newOldMachine, oldMachineErrors, oldMachinesBody } from '../lib/buyback'
import { PackCodes } from '../componenets/inventory/PackScanInput'
import SaleItemAdder from '../componenets/sales/SaleItemAdder'
import { addScannedPack, removeScannedPack } from '../lib/accessories'
import { money } from '../lib/download'
import { hasPrice, isOptionalMoney, OPTIONAL_PRICE_ERROR, priceOrNull } from '../lib/price'
import { numberRange } from '../lib/inputFilters'
import { AMC_CHOICES, amcMonthsOf, periodEnd, reminderLeadError, visitDatesError } from '../lib/sales'
import useReminderLead from '../hooks/useReminderLead'
import ReminderLeadSelect from '../componenets/sales/ReminderLeadSelect'
import VisitDatesInput from '../componenets/sales/VisitDatesInput'
import SearchSelect from '../componenets/ui/SearchSelect'

const WARRANTY_CHOICES = [3, 6, 9, 12]
const PRICE_FILTER = numberRange({ max: 99999999.99, decimals: 2 })
const today = () => new Date().toISOString().slice(0, 10)

// Error text inside a line (server or client)
const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

// Prices go on the tax invoice, so without prices.view there is no form at all (the backend returns 403 too).
// The sale makes a delivery challan; the tax invoice ("Make sale bill" on the sale) is made later, when it is needed,
// and that is where a price left empty now is entered.
export default function SaleCreatePage() {
  const { can } = usePermission()
  if (!can('prices.view')) {
    return (
      <div className="card p-6">
        <h1 className="page-title">New sale</h1>
        <p className="mt-2 text-sm text-slate-600">
          Making a sale needs the <span className="font-medium">See prices</span> access, because the prices go on the invoice.
          Ask an administrator to give it from the Users page.
        </p>
        <Link to="/sales" className="mt-4 btn btn-secondary">Back to sales</Link>
      </div>
    )
  }
  return <SaleForm />
}

/**
 * The sale form. buyback: { hospital, doctorId, machines: [{ item_id, repair_id, serial_no, product, status }], backTo }
 * = the sale of new machine(s) to a hospital that gives back its old machine(s) from open repair jobs: the hospital is
 * fixed, and each old machine goes to a repair check or to stock. Saved with POST /buybacks instead of POST /sales.
 * buyback: { direct: true, backTo } = a direct exchange (no repair job): any hospital, the old machines are entered
 * here (DirectOldMachines). Saved with POST /buybacks/direct.
 */
export function SaleForm({ buyback = null }) {
  const navigate = useNavigate()
  const direct = Boolean(buyback?.direct)
  // A buyback from repair jobs has its hospital fixed; a direct exchange chooses it as a sale does
  const fixedHospital = buyback && !direct ? buyback.hospital : null
  const draftKey = direct ? 'buyback-direct' : buyback ? `buyback-${buyback.hospital.id}-${buyback.machines.map((m) => m.item_id).join('-')}` : 'sale-create'

  // "+ Add new" hospital / doctor: the form is saved and comes back as it was, with the new one chosen
  const { draft, picked } = useDraft(draftKey)
  const [hospitalId, setHospitalId] = useState(fixedHospital ? String(fixedHospital.id) : (draft?.hospitalId ?? ''))
  // A new hospital has no doctor chosen yet
  const [doctorId, setDoctorId] = useState(
    picked?.field === 'hospitalId' ? '' : (draft?.doctorId ?? (buyback?.doctorId ? String(buyback.doctorId) : ''))
  )
  // Buyback: where each old machine goes now, by its repair line (repair = a check first, default; stock = it works)
  const [oldMachines, setOldMachines] = useState(draft?.oldMachines ?? {})
  const oldTo = (m) => oldMachines[m.item_id] ?? 'repair'
  // Direct exchange: the customer's old machines, entered here
  const [directMachines, setDirectMachines] = useState(draft?.directMachines ?? [newOldMachine()])
  const [invoiceDate, setInvoiceDate] = useState(draft?.invoiceDate ?? today())
  const [leadDays, setLeadDays] = useReminderLead(draft?.leadDays ?? null)
  const [notes, setNotes] = useState(draft?.notes ?? '')
  // One list of everything sold, in the order added:
  // machine   { key, kind: 'machine', unit, unit_price, warranty_choice, warranty_custom, amc_choice, amc_months (custom), amc_services, amc_visit_dates (null = spread evenly) }
  // accessory { key, kind: 'accessory', product_id, qty, unit_price, pack_codes?, on_hand? (packs in stock when it was picked) }
  // (A draft saved before the single list had units and accessories apart.)
  const [items, setItems] = useState(() =>
    draft?.items ?? [
      ...(draft?.units ?? []).map((u) => ({ key: crypto.randomUUID(), ...u, kind: 'machine' })),
      ...(draft?.accessories ?? []).map((a) => ({ key: crypto.randomUUID(), ...a, kind: 'accessory' })),
    ]
  )
  // The API still takes machines (units) and accessories apart; errors are named by the place in each (units.0, accessories.0)
  const units = items.filter((l) => l.kind === 'machine')
  const accessories = items.filter((l) => l.kind === 'accessory')
  const [errors, setErrors] = useState({})
  const { newOption, onSelect } = useAddNew(draftKey, () => ({
    hospitalId,
    doctorId,
    invoiceDate,
    leadDays,
    notes,
    items,
    oldMachines,
    directMachines,
  }))
  useFocusFirstError(errors)

  const { data: hospitals } = useGetHospitalOptionsQuery()
  const { data: doctors } = useGetDoctorOptionsQuery({ hospital_id: hospitalId }, { skip: !hospitalId })
  const { data: productData } = useGetProductOptionsQuery({ is_active: true })
  const [createSale, { isLoading: creating }] = useCreateSaleMutation()
  const [createBuyback, { isLoading: buyingBack }] = useCreateBuybackMutation()
  const [createDirectBuyback, { isLoading: exchanging }] = useCreateDirectBuybackMutation()
  const isLoading = creating || buyingBack || exchanging

  const activeHospitals = (hospitals?.data ?? []).filter((h) => !h.label.endsWith('(inactive)'))

  const products = useMemo(() => Object.fromEntries((productData?.data ?? []).map((p) => [String(p.value), p])), [productData])

  // ---- lines
  const addUnit = (unit) => {
    // Product default (0 = No warranty)
    const months = products[String(unit.product?.id)]?.default_warranty_months ?? 12
    const preset = months === 0 || WARRANTY_CHOICES.includes(months)
    setItems((list) => [
      ...list,
      {
        key: crypto.randomUUID(),
        kind: 'machine',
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
  // An accessory picked from the list ({ product, qty_on_hand }): a new line, or one more on its line
  const addAccessory = (row) => {
    const id = String(row.product.id)
    const onHand = row.qty_on_hand
    const same = (l) => l.kind === 'accessory' && String(l.product_id) === id
    setItems((list) =>
      list.some(same)
        ? list.map((l) => (same(l) ? { ...l, on_hand: onHand, qty: String((Number(l.qty) || 0) + 1) } : l))
        : [...list, { key: crypto.randomUUID(), kind: 'accessory', product_id: id, qty: '1', unit_price: '', on_hand: onHand }]
    )
    setErrors({})
  }
  const patchItem = (key, patch) => setItems((list) => list.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const removeItem = (key) => setItems((list) => list.filter((l) => l.key !== key))
  // The accessory lines replaced by next (from the pack helpers), the machines staying where they are
  const withAccessories = (list, next) => {
    let k = 0
    const kept = list.flatMap((l) => (l.kind !== 'accessory' ? [l] : k < next.length ? [next[k++]] : []))
    return [...kept, ...next.slice(k)]
  }
  const warrantyOf = (l) => Number(l.warranty_choice === 'custom' ? l.warranty_custom : l.warranty_choice)

  // ---- totals (preview; the server makes the final GST split, CGST/SGST or IGST, from the hospital's state)
  const gstOf = (productId) => Number(products[String(productId)]?.gst_rate ?? 0)
  const lines = [
    ...units.map((l) => ({ amount: Number(l.unit_price) || 0, gst: gstOf(l.unit.product?.id) })),
    ...accessories.map((a) => ({ amount: (Number(a.qty) || 0) * (Number(a.unit_price) || 0), gst: gstOf(a.product_id) })),
  ]
  const taxable = lines.reduce((s, l) => s + l.amount, 0)
  const pricesPending = units.some((l) => !hasPrice(l.unit_price)) || accessories.some((a) => !hasPrice(a.unit_price))
  const tax = lines.reduce((s, l) => s + Math.round(l.amount * l.gst) / 100, 0)

  // ---- validation
  const validate = () => {
    const e = {}
    if (!hospitalId) e.hospital_id = 'Select the hospital'
    if (!invoiceDate) e.invoice_date = 'Sale date is required'
    else if (invoiceDate > today()) e.invoice_date = 'Sale date cannot be in the future'
    const leadError = reminderLeadError(leadDays)
    if (leadError) e.reminder_lead_days = leadError
    if (items.length === 0) e.lines = 'Add at least one machine or accessory'
    units.forEach((l, i) => {
      if (!isOptionalMoney(l.unit_price)) e[`units.${i}.unit_price`] = OPTIONAL_PRICE_ERROR
      const w = warrantyOf(l)
      if (l.warranty_choice === 'custom' && (!Number.isInteger(w) || w < 1 || w > 120)) e[`units.${i}.warranty_months`] = 'Warranty must be 1 to 120 months'
      const amc = amcMonthsOf(l)
      const services = Number(l.amc_services || 0)
      if (l.amc_choice === 'custom' && (!Number.isInteger(amc) || amc < 1 || amc > 120)) e[`units.${i}.amc_months`] = 'AMC must be 1 to 120 months'
      if (!Number.isInteger(services) || services < 0 || services > 24) e[`units.${i}.amc_services`] = '0 to 24 services'
      else if (services > 0 && amc === 0) e[`units.${i}.amc_services`] = 'Set AMC months for the services'
      else if (services > 0 && amc > 0 && l.amc_visit_dates && invoiceDate) {
        // The AMC runs with the warranty: from the sale date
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
      if (!Number.isInteger(q) || q < 1) e[`accessories.${i}.qty`] = 'Enter 1 or more'
      // Packs on hand when it was picked from the list (a scanned pack's line is checked by the server)
      else if (a.on_hand != null && q > a.on_hand) e[`accessories.${i}.qty`] = `Only ${a.on_hand} in stock`
      else if (q < (a.pack_codes?.length ?? 0)) e[`accessories.${i}.qty`] = `${a.pack_codes.length} packs are scanned: qty must be at least ${a.pack_codes.length}`
      if (!isOptionalMoney(a.unit_price)) e[`accessories.${i}.unit_price`] = OPTIONAL_PRICE_ERROR
    })
    if (direct) Object.assign(e, oldMachineErrors(directMachines, hospitalId))
    return e
  }

  const onSubmit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return

    const body = {
      hospital_id: Number(hospitalId),
      doctor_id: doctorId ? Number(doctorId) : null,
      invoice_date: invoiceDate,
      reminder_lead_days: Number(leadDays),
      notes: notes.trim() || null,
      units: units.map((l) => ({
        unit_id: l.unit.id,
        unit_price: priceOrNull(l.unit_price),
        warranty_months: warrantyOf(l),
        amc_months: amcMonthsOf(l),
        amc_services: Number(l.amc_services || 0),
        // Only when the office changed the dates; otherwise the backend spaces them evenly
        ...(l.amc_visit_dates && Number(l.amc_services) > 0 && amcMonthsOf(l) > 0 ? { amc_visit_dates: l.amc_visit_dates } : {}),
      })),
      accessories: accessories.map((a) => ({
        product_id: Number(a.product_id),
        qty: Number(a.qty),
        unit_price: priceOrNull(a.unit_price),
        ...(a.pack_codes?.length ? { pack_codes: a.pack_codes } : {}),
      })),
    }

    try {
      const res = direct
        ? await createDirectBuyback({ ...body, machines: oldMachinesBody(directMachines) }).unwrap()
        : buyback
          ? await createBuyback({ ...body, machines: buyback.machines.map((m) => ({ repair_item_id: m.item_id, old_machine: oldTo(m) })) }).unwrap()
          : await createSale(body).unwrap()
      const toCollect = (res.data.buyback ?? []).filter((m) => m.to_collect).length
      toast.success(
        direct
          ? `Buyback saved: sale with delivery challan ${res.data.challan?.number ?? ''}.${toCollect ? ` ${toCollect} old machine${toCollect > 1 ? 's' : ''} to collect at the hospital (schedule the delivery with the pickup in the same trip); ours when it reaches the office.` : ' The old machine is ours now.'}`
          : buyback
          ? `Buyback saved: sale with delivery challan ${res.data.challan?.number ?? ''}. Their machine${buyback.machines.length > 1 ? 's' : ''} ${buyback.machines.map((m) => m.serial_no).join(', ')} ${buyback.machines.length > 1 ? 'are' : 'is'} ours now.`
          : `Sale saved with delivery challan ${res.data.challan?.number ?? ''}. Make the sale bill from the sale when it is needed.`,
        { duration: 6000 }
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
  const shown = /^(hospital_id|doctor_id|invoice_date|reminder_lead_days|reminder_lead_months|notes|lines|units\.\d+\.|accessories\.\d+\.|machines$|machines\.\d+\.(unit_id|product_id|mfr_serial_no)$)/
  const general = Object.entries(errors).filter(([k]) => !shown.test(k))

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">{direct ? 'Buyback: direct exchange' : buyback ? 'Buyback: new machine(s) for the customer' : 'New sale'}</h1>
        <Link to={buyback ? buyback.backTo : '/sales'} className="btn btn-secondary">{buyback ? 'Back' : 'Cancel'}</Link>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {general.length > 0 && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {general.map(([k, m]) => <p key={k}>{m}</p>)}
          </div>
        )}

        {direct && (
          <DirectOldMachines
            machines={directMachines}
            setMachines={setDirectMachines}
            hospitalId={hospitalId}
            errors={errors}
            clearError={(k) => setErrors((e) => ({ ...e, [k]: undefined, machines: undefined }))}
          />
        )}

        {buyback && !direct && (
          <div className="card space-y-3 border-sky-200 bg-sky-50/60 p-5 text-sm">
            <p>
              The customer gives back {buyback.machines.length > 1 ? `these ${buyback.machines.length} machines` : 'this machine'} and takes the
              new machine(s) below from our stock. Each old machine becomes ours (a used machine) and its repair line ends. Any standby
              unit still out for them is picked up, also in the same trip as the new machines.
            </p>
            {buyback.machines.map((m) => (
              <fieldset key={m.item_id} className="rounded-lg border border-sky-200 bg-white/70 p-3">
                <legend className="px-1 font-medium">
                  {m.product} <span className="font-mono">{m.serial_no}</span> <span className="font-normal text-slate-500">(repair #{m.repair_id})</span>
                </legend>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2">
                    <input type="radio" name={`old-machine-${m.item_id}`} value="repair" checked={oldTo(m) === 'repair'} onChange={() => setOldMachines((o) => ({ ...o, [m.item_id]: 'repair' }))} />
                    Repair check (stays under repair; later: stock, vendor or scrap)
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`old-machine-${m.item_id}`}
                      value="stock"
                      checked={oldTo(m) === 'stock'}
                      disabled={m.status?.value !== 'under_repair'}
                      onChange={() => setOldMachines((o) => ({ ...o, [m.item_id]: 'stock' }))}
                    />
                    Stock now (it works)
                  </label>
                </div>
                {m.status?.value !== 'under_repair' && (
                  <p className="mt-1 text-xs text-slate-500">It is &ldquo;{m.status?.label}&rdquo;: it comes to stock after it is back at the office.</p>
                )}
              </fieldset>
            ))}
          </div>
        )}

        <div className="card grid gap-4 p-5 sm:grid-cols-4">
          {fixedHospital ? (
            <div className="sm:col-span-2">
              <div className="label mb-1.5">Hospital</div>
              <div className="input bg-slate-50">{fixedHospital.name}{fixedHospital.city ? `, ${fixedHospital.city}` : ''}</div>
            </div>
          ) : (
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Hospital</label>
            <SearchSelect
              value={hospitalId}
              onChange={onSelect('hospital', 'hospitalId', (v) => (setHospitalId(v), setDoctorId('')))}
              className={`input ${errors.hospital_id ? 'input-error' : ''}`}
            >
              {newOption('hospital')}
              <option value="">Select hospital</option>
              {activeHospitals.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
            </SearchSelect>
            <Err msg={errors.hospital_id} />
          </div>
          )}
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
            <label className="label mb-1.5 block">Sale date</label>
            <input type="date" max={today()} value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className={`input ${errors.invoice_date ? 'input-error' : ''}`} />
            <Err msg={errors.invoice_date} />
          </div>
          <ReminderLeadSelect value={leadDays} onChange={setLeadDays} error={errors.reminder_lead_days} />
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Notes (optional)</label>
            <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className="input" />
          </div>
        </div>

        {/* ---- Items: machines and accessories in one list */}
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
            <h2 className="font-semibold">Items ({items.length})</h2>
            <span className="text-xs text-slate-500">
              Machines: our own units in stock, reserved until delivery. Accessories: taken out of stock when the sale is saved.
            </span>
          </div>

          {items.length > 0 && (
            <div className="divide-y">
              {items.map((l) => {
                if (l.kind === 'accessory') {
                  const i = accessories.indexOf(l)
                  const onHand = l.on_hand
                  return (
                    <div key={l.key} className="grid gap-3 p-5 md:grid-cols-12">
                      <div className="md:col-span-5">
                        <span className="badge mb-1 bg-emerald-50 text-emerald-800">Accessory</span>
                        <div className="text-sm font-medium">{products[String(l.product_id)]?.label ?? `Accessory #${l.product_id}`}</div>
                        <div className="text-xs text-slate-500">
                          {products[String(l.product_id)]?.manufacturer ?? ''}{onHand != null ? ` · ${onHand} in stock` : ''} · GST {gstOf(l.product_id)}%
                        </div>
                        <Err msg={errors[`accessories.${i}.product_id`]} />
                        <PackCodes codes={l.pack_codes} onRemove={(c) => setItems((list) => withAccessories(list, removeScannedPack(list.filter((x) => x.kind === 'accessory'), i, c)))} />
                        <Err msg={errors[`accessories.${i}.pack_codes`]} />
                      </div>
                      <div className="md:col-span-2">
                        <label className="label mb-1.5 block">Qty (packs) {onHand !== undefined && <span className="text-slate-400">/ {onHand}</span>}</label>
                        <input inputMode="numeric" value={l.qty} onChange={(e) => patchItem(l.key, { qty: e.target.value.replace(/\D/g, '').slice(0, 6) })} className={`input ${errors[`accessories.${i}.qty`] ? 'input-error' : ''}`} />
                        <Err msg={errors[`accessories.${i}.qty`]} />
                      </div>
                      <div className="md:col-span-2">
                        <label className="label mb-1.5 block">Price per pack (₹)</label>
                        <input inputMode="decimal" placeholder="Not known yet" value={l.unit_price} onChange={(e) => patchItem(l.key, { unit_price: PRICE_FILTER.fn(e.target.value) })} className={`input ${errors[`accessories.${i}.unit_price`] ? 'input-error' : ''}`} />
                        <Err msg={errors[`accessories.${i}.unit_price`]} />
                      </div>
                      <div className="flex items-end justify-between gap-2 md:col-span-3">
                        <div className="pb-2 text-sm text-slate-600">{money((Number(l.qty) || 0) * (Number(l.unit_price) || 0))}</div>
                        <button type="button" onClick={() => removeItem(l.key)} className="btn btn-secondary btn-sm" aria-label="Remove accessory">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  )
                }

                const i = units.indexOf(l)
                return (
                  <div key={l.key} className="grid gap-3 p-5 md:grid-cols-12">
                    <div className="md:col-span-3">
                      <span className="badge mb-1 bg-sky-50 text-sky-800">Machine</span>
                      <div className="font-mono text-sm font-medium">{l.unit.serial_no}</div>
                      <div className="text-sm text-slate-600">{l.unit.product?.name}</div>
                      <div className="text-xs text-slate-500">Mfr serial {l.unit.mfr_serial_no ?? '-'} · GST {gstOf(l.unit.product?.id)}%</div>
                      <Err msg={errors[`units.${i}.unit_id`]} />
                    </div>
                    <div className="md:col-span-2">
                      <label className="label mb-1.5 block">Price (₹, before GST)</label>
                      <input
                        inputMode="decimal"
                        placeholder="Not known yet"
                        value={l.unit_price}
                        onChange={(e) => patchItem(l.key, { unit_price: PRICE_FILTER.fn(e.target.value) })}
                        className={`input ${errors[`units.${i}.unit_price`] ? 'input-error' : ''}`}
                      />
                      <Err msg={errors[`units.${i}.unit_price`]} />
                    </div>
                    <div className="md:col-span-3">
                      <label className="label mb-1.5 block">Warranty</label>
                      <div className="flex gap-2">
                        <SearchSelect value={l.warranty_choice} onChange={(e) => patchItem(l.key, { warranty_choice: e.target.value })} className="input">
                          <option value="0">No warranty</option>
                          {WARRANTY_CHOICES.map((m) => <option key={m} value={m}>{m} months</option>)}
                          <option value="custom">Custom</option>
                        </SearchSelect>
                        {l.warranty_choice === 'custom' && (
                          <input
                            inputMode="numeric"
                            placeholder="Months"
                            value={l.warranty_custom}
                            onChange={(e) => patchItem(l.key, { warranty_custom: e.target.value.replace(/\D/g, '').slice(0, 3) })}
                            className="input w-24"
                          />
                        )}
                      </div>
                      <Err msg={errors[`units.${i}.warranty_months`]} />
                    </div>
                    <div className="md:col-span-2">
                      <label className="label mb-1.5 block">AMC</label>
                      <div className="flex gap-2">
                        <SearchSelect value={l.amc_choice} onChange={(e) => patchItem(l.key, { amc_choice: e.target.value, amc_visit_dates: null, ...(e.target.value ? {} : { amc_services: '' }) })} className={`input ${errors[`units.${i}.amc_months`] ? 'input-error' : ''}`}>
                          <option value="">No AMC</option>
                          {AMC_CHOICES.map((m) => <option key={m} value={m}>{m} months</option>)}
                          <option value="custom">Custom</option>
                        </SearchSelect>
                        {l.amc_choice === 'custom' && (
                          <input inputMode="numeric" placeholder="Months" value={l.amc_months} onChange={(e) => patchItem(l.key, { amc_months: e.target.value.replace(/\D/g, '').slice(0, 3), amc_visit_dates: null })} className="input w-20" />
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
                          onChange={(e) => patchItem(l.key, { amc_services: e.target.value.replace(/\D/g, '').slice(0, 2), amc_visit_dates: null })}
                          className={`input ${errors[`units.${i}.amc_services`] ? 'input-error' : ''}`}
                        />
                        <Err msg={errors[`units.${i}.amc_services`]} />
                      </div>
                      <button type="button" onClick={() => removeItem(l.key)} className="btn btn-secondary btn-sm mt-7" aria-label="Remove machine">
                        <Trash2 size={14} />
                      </button>
                    </div>
                    {amcMonthsOf(l) > 0 && invoiceDate && (
                      <div className="md:col-span-12">
                        <p className="mb-2 text-xs text-slate-500">
                          The AMC runs alongside the warranty, from the sale date.
                        </p>
                        <VisitDatesInput
                          from={invoiceDate}
                          to={periodEnd(invoiceDate, amcMonthsOf(l))}
                          count={Number(l.amc_services || 0)}
                          value={l.amc_visit_dates}
                          onChange={(d) => patchItem(l.key, { amc_visit_dates: d })}
                          error={errors[`units.${i}.amc_visit_dates`]}
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <SaleItemAdder
            selectedUnitIds={units.map((u) => u.unit.id)}
            onAddUnit={addUnit}
            onAddAccessory={addAccessory}
            onPack={(pack, current) => {
              const next = addScannedPack(current.filter((l) => l.kind === 'accessory'), pack, { kind: 'accessory', unit_price: '' })
              if (typeof next === 'string') return next
              if (next.length > 50) return 'At most 50 accessories.'
              setItems((list) => withAccessories(list, next))
              setErrors({})
            }}
            items={items}
            unitsFull={units.length >= 100}
            accessoriesFull={accessories.length >= 50}
          />
        </div>

        <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="text-sm">
            {errors.lines && <p className="mb-1 text-red-600">{errors.lines}</p>}
            <p>Taxable: <span className="font-semibold">{money(taxable)}</span></p>
            <p>GST (approx.): <span className="font-semibold">{money(tax)}</span></p>
            <p className="text-base">Total: <span className="font-semibold">{money(taxable + tax)}</span></p>
            <p className="mt-1 text-xs text-slate-500">CGST + SGST for the same state as the company, otherwise IGST. The invoice shows the exact split.</p>
            <p className="mt-2 max-w-md rounded-md bg-sky-50 px-3 py-2 text-xs text-sky-800">
              A delivery challan is made now. The tax invoice is made from the sale with &ldquo;Make sale bill&rdquo; when the
              customer needs it (before or after the delivery), and sent on WhatsApp then. A cash sale can stay without one.
            </p>
            {pricesPending && (
              <p className="mt-2 max-w-md rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Some prices are empty. Enter them when you make the sale bill.
              </p>
            )}
          </div>
          <button type="submit" disabled={isLoading} className="btn btn-primary">
            {isLoading ? 'Saving...' : 'Save sale'}
          </button>
        </div>
      </form>
    </div>
  )
}
