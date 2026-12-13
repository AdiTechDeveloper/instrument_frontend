import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

import { money } from '../../lib/download'
import { numberRange } from '../../lib/inputFilters'

const WARRANTY_CHOICES = [3, 6, 9, 12]
const PRICE_FILTER = numberRange({ max: 99999999.99, decimals: 2 })
const isMoney = (v) => /^\d+(\.\d{1,2})?$/.test(v ?? '')
const today = () => new Date().toISOString().slice(0, 10)
const digits = (v, n) => v.replace(/\D/g, '').slice(0, n)
const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

/**
 * Demo / emergency -> sale ka form. Sirf woh units jo hospital par hain (atStatus). Price proforma se bhara
 * aata hai (agar ho), warranty / AMC sale jaisa. Unit pehle se hospital par hai, isliye delivery nahi.
 * source: { id, hospital, doctor, items: [{ id, outcome, unit, product, unit_price? }] }
 * convert: RTK mutation trigger ({ id, ...body }).
 */
export default function ConvertToSaleForm({ source, products, atStatus, convert, isLoading, backTo, backLabel }) {
  const navigate = useNavigate()
  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [String(p.value), p])), [products])
  const atHospital = source.items.filter((i) => i.unit && i.outcome === 'out' && i.unit.status.value === atStatus)

  const [lines, setLines] = useState(() =>
    atHospital.map((i) => {
      const months = productMap[String(i.product?.id)]?.default_warranty_months || 12
      const preset = WARRANTY_CHOICES.includes(months)
      return {
        item: i,
        selected: true,
        unit_price: i.unit_price ?? '',
        warranty_choice: preset ? String(months) : 'custom',
        warranty_custom: preset ? '' : String(months),
        amc_months: '',
        amc_services: '',
      }
    })
  )
  const [invoiceDate, setInvoiceDate] = useState(today())
  const [leadMonths, setLeadMonths] = useState('1')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})

  const patch = (i, p) => setLines((list) => list.map((l, j) => (j === i ? { ...l, ...p } : l)))
  const warrantyOf = (l) => Number(l.warranty_choice === 'custom' ? l.warranty_custom : l.warranty_choice)
  const chosen = lines.map((l, i) => ({ ...l, index: i })).filter((l) => l.selected)
  const gstOf = (l) => Number(productMap[String(l.item.product?.id)]?.gst_rate ?? 0)
  const taxable = chosen.reduce((s, l) => s + (Number(l.unit_price) || 0), 0)
  const tax = chosen.reduce((s, l) => s + Math.round((Number(l.unit_price) || 0) * gstOf(l)) / 100, 0)

  const submit = async (ev) => {
    ev.preventDefault()
    const e = {}
    if (!invoiceDate || invoiceDate > today()) e.invoice_date = 'Invoice date cannot be in the future'
    if (chosen.length === 0) e.units = 'Choose at least one unit to sell'
    chosen.forEach((l, k) => {
      if (!isMoney(l.unit_price)) e[`units.${k}.unit_price`] = 'Enter the price (max 2 decimals)'
      const w = warrantyOf(l)
      if (!Number.isInteger(w) || w < 1 || w > 120) e[`units.${k}.warranty_months`] = 'Warranty must be 1 to 120 months'
      const amc = Number(l.amc_months || 0)
      const services = Number(l.amc_services || 0)
      if (amc > 120) e[`units.${k}.amc_months`] = 'At most 120 months'
      if (services > 24) e[`units.${k}.amc_services`] = 'At most 24'
      else if (services > 0 && amc === 0) e[`units.${k}.amc_services`] = 'Set AMC months for the services'
    })
    setErrors(e)
    if (Object.keys(e).length) return

    try {
      const res = await convert({
        id: source.id,
        invoice_date: invoiceDate,
        reminder_lead_months: Number(leadMonths),
        notes: notes.trim() || null,
        units: chosen.map((l) => ({
          unit_id: l.item.unit.id,
          unit_price: l.unit_price,
          warranty_months: warrantyOf(l),
          amc_months: Number(l.amc_months || 0),
          amc_services: Number(l.amc_services || 0),
        })),
      }).unwrap()
      toast.success(`Sold. Tax invoice ${res.data.invoice?.number ?? ''} created.`)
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

  // Server errors units.<k> chuni hui lines ke index par aate hain; line i ka k nikaalo
  const errFor = (i, field) => {
    const k = chosen.findIndex((l) => l.index === i)
    return k === -1 ? undefined : errors[`units.${k}.${field}`]
  }
  const general = Object.entries(errors).filter(([k]) => !/^(units\.|invoice_date|units$)/.test(k))

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <Link to={backTo} className="text-sm text-slate-500 hover:underline">← {backLabel}</Link>
          <h1 className="page-title">Convert to sale</h1>
          <p className="text-sm text-slate-600">{source.hospital?.name}{source.doctor ? ` · ${source.doctor.name}` : ''}</p>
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
            <label className="label mb-1.5 block">Invoice date</label>
            <input type="date" max={today()} value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className={`input ${errors.invoice_date ? 'input-error' : ''}`} />
            <Err msg={errors.invoice_date} />
          </div>
          <div>
            <label className="label mb-1.5 block">Remind before expiry</label>
            <select value={leadMonths} onChange={(e) => setLeadMonths(e.target.value)} className="input">
              {[1, 2, 3].map((m) => <option key={m} value={m}>{m} month{m > 1 ? 's' : ''} before</option>)}
            </select>
          </div>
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
                <input inputMode="decimal" disabled={!l.selected} value={l.unit_price} onChange={(e) => patch(i, { unit_price: PRICE_FILTER.fn(e.target.value) })} className={`input ${errFor(i, 'unit_price') ? 'input-error' : ''}`} />
                <Err msg={errFor(i, 'unit_price')} />
              </div>
              <div className="md:col-span-3">
                <label className="label mb-1.5 block">Warranty</label>
                <div className="flex gap-2">
                  <select disabled={!l.selected} value={l.warranty_choice} onChange={(e) => patch(i, { warranty_choice: e.target.value })} className="input">
                    {WARRANTY_CHOICES.map((m) => <option key={m} value={m}>{m} months</option>)}
                    <option value="custom">Custom</option>
                  </select>
                  {l.warranty_choice === 'custom' && (
                    <input inputMode="numeric" disabled={!l.selected} placeholder="Months" value={l.warranty_custom} onChange={(e) => patch(i, { warranty_custom: digits(e.target.value, 3) })} className="input w-24" />
                  )}
                </div>
                <Err msg={errFor(i, 'warranty_months')} />
              </div>
              <div className="md:col-span-2">
                <label className="label mb-1.5 block">AMC months</label>
                <input inputMode="numeric" disabled={!l.selected} placeholder="0 = none" value={l.amc_months} onChange={(e) => patch(i, { amc_months: digits(e.target.value, 3) })} className={`input ${errFor(i, 'amc_months') ? 'input-error' : ''}`} />
                <Err msg={errFor(i, 'amc_months')} />
              </div>
              <div className="md:col-span-2">
                <label className="label mb-1.5 block">AMC services</label>
                <input inputMode="numeric" disabled={!l.selected} value={l.amc_services} onChange={(e) => patch(i, { amc_services: digits(e.target.value, 2) })} className={`input ${errFor(i, 'amc_services') ? 'input-error' : ''}`} />
                <Err msg={errFor(i, 'amc_services')} />
              </div>
            </div>
          ))}
        </div>

        <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="text-sm">
            {errors.units && <p className="mb-1 text-red-600">{errors.units}</p>}
            <p>Taxable: <span className="font-semibold">{money(taxable)}</span> + GST approx. {money(tax)}</p>
            <p className="text-base">Total: <span className="font-semibold">{money(taxable + tax)}</span></p>
          </div>
          <button type="submit" disabled={isLoading} className="btn btn-primary">
            {isLoading ? 'Saving...' : `Sell ${chosen.length} unit${chosen.length === 1 ? '' : 's'} and create tax invoice`}
          </button>
        </div>
      </form>
    </div>
  )
}
