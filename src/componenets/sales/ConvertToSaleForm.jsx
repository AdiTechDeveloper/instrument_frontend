import { useMemo, useState } from 'react'
import useFocusFirstError from '../../hooks/useFocusFirstError'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { hasPrice, isOptionalMoney, OPTIONAL_PRICE_ERROR, priceOrNull } from '../../lib/price'

import { formatDate, money } from '../../lib/download'
import { numberRange } from '../../lib/inputFilters'
import { AMC_CHOICES, amcMonthsOf, reminderLeadError, todayISO } from '../../lib/sales'
import useReminderLead from '../../hooks/useReminderLead'
import usePhonePicker, { customerContacts } from '../../hooks/usePhonePicker'
import PhonePicker from '../ui/PhonePicker'
import ReminderLeadSelect from './ReminderLeadSelect'
import SearchSelect from '../ui/SearchSelect'

const WARRANTY_CHOICES = [3, 6, 9, 12]
const PRICE_FILTER = numberRange({ max: 99999999.99, decimals: 2 })
const today = () => new Date().toISOString().slice(0, 10)
const digits = (v, n) => v.replace(/\D/g, '').slice(0, n)
const fmt = (d) => (d ? formatDate(d) : '-')
const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

/**
 * Demo / emergency -> sale form. Only the units at the hospital (atStatus). Prices are prefilled from the proforma
 * (if any), warranty / AMC as in a sale. The unit is already at the hospital, so there is no delivery.
 * A standby case uses the same form (the customer kept the standby unit): different title / intro.
 * source: { id, hospital, doctor, items: [{ id, outcome, unit, product, unit_price?, keep_warranty? }], accessories? }
 * Lent accessories (items without unit, or source.accessories) can be sold too: qty + price.
 * keep_warranty (standby keep): mode 'copy' = copy A's warranty / AMC dates (no inputs), 'from_standby' = enter months,
 * the warranty counts from the standby day.
 * The sale gets a delivery challan; its tax invoice is made later from the sale ("Make sale bill").
 * The "sale confirmed" message goes on WhatsApp to the numbers ticked (none ticked = not sent).
 * convert: RTK mutation trigger ({ id, ...body }).
 */
export default function ConvertToSaleForm({ source, products, atStatus, convert, isLoading, backTo, backLabel, title = 'Convert to sale', intro = null }) {
  const navigate = useNavigate()
  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [String(p.value), p])), [products])
  const atHospital = source.items.filter((i) => i.unit && i.outcome === 'out' && i.unit.status.value === atStatus)
  const lentAccessories =
    source.accessories ??
    source.items
      .filter((i) => i.is_accessory && i.outcome === 'out' && i.pending_qty > 0)
      .map((i) => ({ item_id: i.id, product: i.product, pending: i.pending_qty, unit_price: i.unit_price }))

  const [lines, setLines] = useState(() =>
    atHospital.map((i) => {
      // Product default (0 = No warranty)
      const months = productMap[String(i.product?.id)]?.default_warranty_months ?? 12
      const preset = months === 0 || WARRANTY_CHOICES.includes(months)
      return {
        item: i,
        selected: true,
        unit_price: i.unit_price ?? '',
        warranty_choice: preset ? String(months) : 'custom',
        warranty_custom: preset ? '' : String(months),
        amc_choice: '',
        amc_months: '',
        amc_services: '',
      }
    })
  )
  const [accLines, setAccLines] = useState(() =>
    lentAccessories.map((a) => ({ acc: a, selected: false, qty: String(a.pending), unit_price: a.unit_price && Number(a.unit_price) > 0 ? String(a.unit_price) : '' }))
  )
  const [invoiceDate, setInvoiceDate] = useState(today())
  const [leadDays, setLeadDays] = useReminderLead()
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})
  useFocusFirstError(errors)
  const picker = usePhonePicker(() => customerContacts(source.hospital, source.doctor))
  const { chosen: phones } = picker

  const patch = (i, p) => setLines((list) => list.map((l, j) => (j === i ? { ...l, ...p } : l)))
  const warrantyOf = (l) => Number(l.warranty_choice === 'custom' ? l.warranty_custom : l.warranty_choice)
  const chosen = lines.map((l, i) => ({ ...l, index: i })).filter((l) => l.selected)
  const gstOf = (l) => Number(productMap[String(l.item.product?.id)]?.gst_rate ?? 0)
  const patchAcc = (i, p) => setAccLines((list) => list.map((l, j) => (j === i ? { ...l, ...p } : l)))
  const chosenAcc = accLines.map((l, i) => ({ ...l, index: i })).filter((l) => l.selected)
  const accGst = (l) => Number(productMap[String(l.acc.product?.id ?? l.acc.product_id)]?.gst_rate ?? 0)
  const accValue = (l) => (Number(l.unit_price) || 0) * (Number(l.qty) || 0)
  const taxable = chosen.reduce((s, l) => s + (Number(l.unit_price) || 0), 0) + chosenAcc.reduce((s, l) => s + accValue(l), 0)
  const tax =
    chosen.reduce((s, l) => s + Math.round((Number(l.unit_price) || 0) * gstOf(l)) / 100, 0) +
    chosenAcc.reduce((s, l) => s + Math.round(accValue(l) * accGst(l)) / 100, 0)
  const copies = (l) => l.item.keep_warranty?.mode === 'copy'
  const pricesPending = chosen.some((l) => !hasPrice(l.unit_price)) || chosenAcc.some((l) => !hasPrice(l.unit_price))

  const submit = async (ev) => {
    ev.preventDefault()
    const e = {}
    const leadError = reminderLeadError(leadDays)
    if (leadError) e.reminder_lead_days = leadError
    if (!invoiceDate || invoiceDate > today()) e.invoice_date = 'Sale date cannot be in the future'
    if (chosen.length === 0 && chosenAcc.length === 0) e.units = 'Choose at least one unit or accessory to sell'
    chosenAcc.forEach((l, k) => {
      const q = Number(l.qty)
      if (!Number.isInteger(q) || q < 1 || q > l.acc.pending) e[`accessories.${k}.qty`] = `1 to ${l.acc.pending}`
      if (!isOptionalMoney(l.unit_price)) e[`accessories.${k}.unit_price`] = OPTIONAL_PRICE_ERROR
    })
    chosen.forEach((l, k) => {
      if (!isOptionalMoney(l.unit_price)) e[`units.${k}.unit_price`] = OPTIONAL_PRICE_ERROR
      if (copies(l)) return
      const w = warrantyOf(l)
      if (l.warranty_choice === 'custom' && (!Number.isInteger(w) || w < 1 || w > 120)) e[`units.${k}.warranty_months`] = 'Warranty must be 1 to 120 months'
      const amc = amcMonthsOf(l)
      const services = Number(l.amc_services || 0)
      if (l.amc_choice === 'custom' && (amc < 1 || amc > 120)) e[`units.${k}.amc_months`] = 'AMC must be 1 to 120 months'
      if (services > 24) e[`units.${k}.amc_services`] = 'At most 24'
      else if (services > 0 && amc === 0) e[`units.${k}.amc_services`] = 'Set AMC months for the services'
    })
    // A typed number not added yet: the message shows under the number box and goes once it is added
    const pendingPhone = picker.check()
    if (pendingPhone) picker.setError(pendingPhone)
    else if (phones.length > 5) e.phones = 'At most 5 numbers.'
    setErrors(e)
    if (Object.keys(e).length || pendingPhone) return

    try {
      const res = await convert({
        id: source.id,
        invoice_date: invoiceDate,
        reminder_lead_days: Number(leadDays),
        notes: notes.trim() || null,
        units: chosen.map((l) =>
          copies(l)
            ? { unit_id: l.item.unit.id, unit_price: priceOrNull(l.unit_price) }
            : {
                unit_id: l.item.unit.id,
                unit_price: priceOrNull(l.unit_price),
                warranty_months: warrantyOf(l),
                amc_months: amcMonthsOf(l),
                amc_services: Number(l.amc_services || 0),
              }
        ),
        accessories: chosenAcc.map((l) => ({ item_id: l.acc.item_id, qty: Number(l.qty), unit_price: priceOrNull(l.unit_price) })),
        phones,
      }).unwrap()
      toast.success(`Sold, with delivery challan ${res.data.challan?.number ?? ''}. Make the sale bill from the sale when it is needed.`, { duration: 6000 })
      navigate(`/sales/${res.data.id}`)
    } catch (err) {
      if (err?.status === 422 && err.data?.errors) {
        setErrors(Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [k, v[0]])))
        toast.error('Please check the form.')
      } else if (err?.status === 403) {
        toast.error(err.data?.message ?? 'You cannot convert this.')
      }
    }
  }

  // Server errors units.<k> use the index among the chosen lines; find k for line i
  const errFor = (i, field) => {
    const k = chosen.findIndex((l) => l.index === i)
    return k === -1 ? undefined : errors[`units.${k}.${field}`]
  }
  const accErr = (i, field) => {
    const k = chosenAcc.findIndex((l) => l.index === i)
    return k === -1 ? undefined : errors[`accessories.${k}.${field}`]
  }
  const general = Object.entries(errors).filter(([k]) => !/^(units\.|invoice_date|reminder_lead_days|units$|accessories\.|phones)/.test(k))
  const phoneError = errors.phones ?? Object.entries(errors).find(([k]) => k.startsWith('phones.'))?.[1]
  const what = [chosen.length && `${chosen.length} unit${chosen.length === 1 ? '' : 's'}`, chosenAcc.length && `${chosenAcc.length} accessor${chosenAcc.length === 1 ? 'y' : 'ies'}`]
    .filter(Boolean)
    .join(' + ')

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <Link to={backTo} className="text-sm text-slate-500 hover:underline">← {backLabel}</Link>
          <h1 className="page-title">{title}</h1>
          <p className="text-sm text-slate-600">{source.hospital?.name}{source.doctor ? ` · ${source.doctor.name}` : ''}</p>
          {intro && <p className="mt-2 max-w-3xl rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{intro}</p>}
        </div>
      </div>

      <form onSubmit={submit} noValidate className="space-y-4">
        {general.length > 0 && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {general.map(([k, m]) => <p key={k}>{m}</p>)}
          </div>
        )}

        <div className="card grid gap-4 p-5 sm:grid-cols-4">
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
          <p className="text-xs text-slate-500 sm:col-span-4">
            The units are already at the hospital, so no delivery is needed: they become Sold now. Units not ticked stay at the hospital.
          </p>
        </div>

        <div className="card divide-y">
          {lines.map((l, i) => (
            <div key={l.item.id} className={`grid gap-3 p-5 md:grid-cols-12 ${l.selected ? '' : 'opacity-50'}`}>
              <label className="flex items-start gap-3 md:col-span-3">
                <input type="checkbox" checked={l.selected} onChange={(e) => patch(i, { selected: e.target.checked })} className="mt-1" />
                <span>
                  <span className="block font-mono text-sm font-medium">{l.item.unit.serial_no}</span>
                  <span className="block text-sm text-slate-600">{l.item.product?.name}</span>
                  <span className="block text-xs text-slate-500">{l.item.unit_price ? `Proforma ${money(l.item.unit_price)} · ` : ''}GST {gstOf(l)}%</span>
                  <Err msg={errFor(i, 'unit_id')} />
                </span>
              </label>
              <div className="md:col-span-2">
                <label className="label mb-1.5 block">Price (₹, before GST)</label>
                <input inputMode="decimal" placeholder="Not known yet" disabled={!l.selected} value={l.unit_price} onChange={(e) => patch(i, { unit_price: PRICE_FILTER.fn(e.target.value) })} className={`input ${errFor(i, 'unit_price') ? 'input-error' : ''}`} />
                <Err msg={errFor(i, 'unit_price')} />
              </div>
              {copies(l) ? (
                <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900 md:col-span-7">
                  <p className="font-medium">Same warranty and AMC as their machine had (we sold it)</p>
                  <p>
                    {l.item.keep_warranty.warranty_end
                      ? <>Warranty {fmt(l.item.keep_warranty.warranty_start)} to {fmt(l.item.keep_warranty.warranty_end)}{l.item.keep_warranty.warranty_end < todayISO() && ' (already ended)'}</>
                      : 'No warranty'}
                  </p>
                  {l.item.keep_warranty.amc_end ? (
                    <p>
                      AMC {fmt(l.item.keep_warranty.amc_start)} to {fmt(l.item.keep_warranty.amc_end)} · {l.item.keep_warranty.amc_services} service visit(s) left
                      {l.item.keep_warranty.amc_end < todayISO() && ' (already ended)'}
                    </p>
                  ) : <p>No AMC</p>}
                </div>
              ) : (
              <>
              <div className="md:col-span-3">
                <label className="label mb-1.5 block">Warranty</label>
                <div className="flex gap-2">
                  <SearchSelect disabled={!l.selected} value={l.warranty_choice} onChange={(e) => patch(i, { warranty_choice: e.target.value })} className="input">
                    <option value="0">No warranty</option>
                    {WARRANTY_CHOICES.map((m) => <option key={m} value={m}>{m} months</option>)}
                    <option value="custom">Custom</option>
                  </SearchSelect>
                  {l.warranty_choice === 'custom' && (
                    <input inputMode="numeric" disabled={!l.selected} placeholder="Months" value={l.warranty_custom} onChange={(e) => patch(i, { warranty_custom: digits(e.target.value, 3) })} className="input w-24" />
                  )}
                </div>
                <Err msg={errFor(i, 'warranty_months')} />
                {l.item.keep_warranty?.mode === 'from_standby' && (
                  <p className="mt-1 text-xs text-slate-500">We did not sell their machine: warranty and AMC count from {fmt(l.item.keep_warranty.warranty_start)}, the day this unit went on standby.</p>
                )}
              </div>
              <div className="md:col-span-2">
                <label className="label mb-1.5 block">AMC</label>
                <div className="flex gap-2">
                  <SearchSelect disabled={!l.selected} value={l.amc_choice} onChange={(e) => patch(i, { amc_choice: e.target.value, ...(e.target.value ? {} : { amc_services: '' }) })} className={`input ${errFor(i, 'amc_months') ? 'input-error' : ''}`}>
                    <option value="">No AMC</option>
                    {AMC_CHOICES.map((m) => <option key={m} value={m}>{m} months</option>)}
                    <option value="custom">Custom</option>
                  </SearchSelect>
                  {l.amc_choice === 'custom' && (
                    <input inputMode="numeric" disabled={!l.selected} placeholder="Months" value={l.amc_months} onChange={(e) => patch(i, { amc_months: digits(e.target.value, 3) })} className="input w-20" />
                  )}
                </div>
                <Err msg={errFor(i, 'amc_months')} />
              </div>
              <div className="md:col-span-2">
                <label className="label mb-1.5 block">AMC services (visits)</label>
                <input inputMode="numeric" disabled={!l.selected || !l.amc_choice} placeholder={l.amc_choice ? 'e.g. 2' : 'Choose AMC'} value={l.amc_services} onChange={(e) => patch(i, { amc_services: digits(e.target.value, 2) })} className={`input ${errFor(i, 'amc_services') ? 'input-error' : ''}`} />
                <Err msg={errFor(i, 'amc_services')} />
              </div>
              {l.amc_choice && (
                <p className="text-xs text-slate-500 md:col-span-12">
                  The AMC runs alongside the warranty. Visit dates are spread evenly; change them later on Warranty &amp; AMC.
                </p>
              )}
              </>
              )}
            </div>
          ))}
        </div>

        {accLines.length > 0 && (
          <div className="card divide-y">
            <div className="px-5 py-3">
              <h2 className="font-semibold">Lent accessories</h2>
              <p className="text-xs text-slate-500">Tick the ones the customer is buying. The rest stay out and are counted back as usual.</p>
            </div>
            {accLines.map((l, i) => (
              <div key={l.acc.item_id} className={`grid gap-3 p-5 md:grid-cols-12 ${l.selected ? '' : 'opacity-50'}`}>
                <label className="flex items-start gap-3 md:col-span-5">
                  <input type="checkbox" checked={l.selected} onChange={(e) => patchAcc(i, { selected: e.target.checked })} className="mt-1" />
                  <span>
                    <span className="block text-sm font-medium">{l.acc.product?.name ?? l.acc.product}</span>
                    <span className="block text-xs text-slate-500">{l.acc.pending} out · GST {accGst(l)}%</span>
                  </span>
                </label>
                <div className="md:col-span-2">
                  <label className="label mb-1.5 block">Qty</label>
                  <input inputMode="numeric" disabled={!l.selected} value={l.qty} onChange={(e) => patchAcc(i, { qty: digits(e.target.value, 4) })} className={`input ${accErr(i, 'qty') ? 'input-error' : ''}`} />
                  <Err msg={accErr(i, 'qty')} />
                </div>
                <div className="md:col-span-3">
                  <label className="label mb-1.5 block">Price each (₹, before GST)</label>
                  <input inputMode="decimal" placeholder="Not known yet" disabled={!l.selected} value={l.unit_price} onChange={(e) => patchAcc(i, { unit_price: PRICE_FILTER.fn(e.target.value) })} className={`input ${accErr(i, 'unit_price') ? 'input-error' : ''}`} />
                  <Err msg={accErr(i, 'unit_price')} />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="card p-5">
          <PhonePicker
            picker={picker}
            id={`sale-extra-${source.id}`}
            legend="Send the &quot;sale confirmed&quot; message on WhatsApp to"
            emptyText="No mobile number saved for this hospital or doctor. Add one below, or leave it empty to send nothing."
          />
          {phoneError && <p className="mt-1 text-sm text-red-600">{phoneError}</p>}
          <p className="mt-2 text-xs text-slate-500">Untick a number to skip it. With no number ticked, nothing is sent.</p>
        </div>

        <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="text-sm">
            {errors.units && <p className="mb-1 text-red-600">{errors.units}</p>}
            <p>Taxable: <span className="font-semibold">{money(taxable)}</span> + GST approx. {money(tax)}</p>
            <p className="text-base">Total: <span className="font-semibold">{money(taxable + tax)}</span></p>
            <p className="mt-2 max-w-md rounded-md bg-sky-50 px-3 py-2 text-xs text-sky-800">
              A delivery challan is made now. The tax invoice is made from the sale with &ldquo;Make sale bill&rdquo; when it is needed.
            </p>
            {pricesPending && (
              <p className="mt-2 max-w-md rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Some prices are empty. Enter them when you make the sale bill.
              </p>
            )}
          </div>
          <button type="submit" disabled={isLoading} className="btn btn-primary">
            {isLoading ? 'Saving...' : `Sell ${what || 'nothing'}`}
          </button>
        </div>
      </form>
    </div>
  )
}
