import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Trash2, X } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import useFocusFirstError from '../hooks/useFocusFirstError'
import useAddNew, { useDraft } from '../hooks/useAddNew'
import { useCreatePurchaseMutation, useGetProductOptionsQuery } from '../../features/inventory/inventoryApi'
import { useGetManufacturerOptionsQuery } from '../../features/manufacturers/manufacturersApi'
import { money } from '../lib/download'
import { numberRange } from '../lib/inputFilters'
import { hasPrice, isOptionalMoney, OPTIONAL_PRICE_ERROR, priceOrNull } from '../lib/price'
import SearchSelect from '../componenets/ui/SearchSelect'

const MAX_SERIALS = 200
const COST_FILTER = numberRange({ max: 99999999.99, decimals: 2 })
// The serial on the machine's plate: letters, numbers and - / . _ (no spaces). The backend checks the same.
const SERIAL_ALLOWED = /[^A-Za-z0-9\-/._]/g
const SERIAL_RE = /^[A-Za-z0-9][A-Za-z0-9\-/._]*$/

const today = () => new Date().toISOString().slice(0, 10)
const newKey = () => crypto.randomUUID()
const newSerial = () => ({ key: newKey(), value: '' })
const newLine = () => ({ key: newKey(), product_id: '', qty: '1', unit_cost: '', serials: [newSerial()] })
const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

/**
 * Purchase: we buy straight from the manufacturer. Choose the manufacturer first; only its products are offered.
 * Each piece of a machine (serialized) gets its manufacturer serial in its own box ("+ Add serial"). Scanning with a
 * barcode scanner (which presses Enter) opens the next empty box by itself.
 */
export default function PurchaseCreatePage() {
  const navigate = useNavigate()
  const { can } = usePermission()
  const showCost = can('prices.view')

  // "+ Add new" manufacturer / product: the form is saved and comes back as it was, with the new one chosen
  const { draft, picked } = useDraft('purchase-create')
  const [manufacturerId, setManufacturerId] = useState(draft?.manufacturerId ?? '')
  const [invoiceNo, setInvoiceNo] = useState(draft?.invoiceNo ?? '')
  const [invoiceDate, setInvoiceDate] = useState(draft?.invoiceDate ?? today())
  const [notes, setNotes] = useState(draft?.notes ?? '')
  const [lines, setLines] = useState(() => {
    if (!draft) return [newLine()]
    // A new manufacturer: the old lines held another manufacturer's products
    if (picked?.field === 'manufacturerId') return [newLine()]
    // A new product on a line: start that line fresh
    const m = picked?.field.match(/^lines\.(\d+)\.product_id$/)
    if (m) return draft.lines.map((l, j) => (j === Number(m[1]) ? { ...l, serials: [newSerial()], qty: '1' } : l))
    return draft.lines
  })
  const [errors, setErrors] = useState({})
  const { newOption, onSelect } = useAddNew('purchase-create', () => ({
    manufacturerId,
    invoiceNo,
    invoiceDate,
    notes,
    lines,
  }))
  useFocusFirstError(errors)

  const { data: manufacturers } = useGetManufacturerOptionsQuery()
  const { data: productData } = useGetProductOptionsQuery(
    { is_active: true, manufacturer_id: manufacturerId },
    { skip: !manufacturerId }
  )
  const [createPurchase, { isLoading }] = useCreatePurchaseMutation()

  const activeManufacturers = (manufacturers?.data ?? []).filter((m) => !m.label.endsWith('(inactive)'))
  const products = useMemo(() => productData?.data ?? [], [productData])
  const productType = (id) => products.find((p) => String(p.value) === String(id))?.type

  // ---- line helpers
  const patchLine = (i, patch) => setLines((list) => list.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const patchSerial = (i, k, value) =>
    setLines((list) => list.map((l, j) => (j === i ? { ...l, serials: l.serials.map((s, n) => (n === k ? { ...s, value } : s)) } : l)))
  const addSerial = (i) => {
    const serial = newSerial()
    setLines((list) => list.map((l, j) => (j === i ? { ...l, serials: [...l.serials, serial] } : l)))
    // Cursor in the new box
    requestAnimationFrame(() => document.getElementById(`serial-${serial.key}`)?.focus())
  }
  const removeSerial = (i, k) =>
    setLines((list) => list.map((l, j) => (j === i ? { ...l, serials: l.serials.length > 1 ? l.serials.filter((_, n) => n !== k) : [newSerial()] } : l)))

  const lineQty = (l) => (productType(l.product_id) === 'serialized' ? l.serials.filter((s) => s.value.trim()).length : Number(l.qty) || 0)
  const total = lines.reduce((sum, l) => sum + lineQty(l) * (Number(l.unit_cost) || 0), 0)

  const changeManufacturer = (id) => {
    setManufacturerId(id)
    // Another manufacturer's products cannot be in this purchase
    if (lines.some((l) => l.product_id)) toast('Lines cleared: choose products of the new manufacturer.', { icon: 'ℹ️' })
    setLines([newLine()])
    setErrors({})
  }

  // ---- validation (the backend checks the same rules)
  const validate = () => {
    const e = {}
    if (!manufacturerId) e.manufacturer_id = 'Choose the manufacturer'
    if (!invoiceNo.trim()) e.invoice_no = 'Invoice no is required'
    if (!invoiceDate) e.invoice_date = 'Invoice date is required'
    else if (invoiceDate > today()) e.invoice_date = 'Invoice date cannot be in the future'
    if (lines.length === 0) e.items = 'Add at least one line'

    const seen = new Map() // "productId|serial" -> first position
    lines.forEach((l, i) => {
      const type = productType(l.product_id)
      if (!l.product_id) e[`items.${i}.product_id`] = 'Select a product'
      if (showCost) {
        // May be left empty when not known yet: added later on the purchase page
        if (!isOptionalMoney(l.unit_cost)) e[`items.${i}.unit_cost`] = OPTIONAL_PRICE_ERROR
      }
      if (type === 'serialized') {
        const filled = l.serials.filter((s) => s.value.trim())
        if (filled.length === 0) e[`items.${i}.mfr_serials`] = 'Add at least one serial number'
        if (l.serials.length > MAX_SERIALS) e[`items.${i}.mfr_serials`] = `At most ${MAX_SERIALS} machines per line`
        l.serials.forEach((s, k) => {
          const v = s.value.trim()
          if (!v) {
            // Empty box: if other serials are filled, just say so (or remove it)
            if (filled.length > 0) e[`items.${i}.mfr_serials.${k}`] = 'Enter the serial or remove this box'
            return
          }
          if (!SERIAL_RE.test(v)) e[`items.${i}.mfr_serials.${k}`] = 'Use letters, numbers and - / . _ only'
          else if (v.length > 100) e[`items.${i}.mfr_serials.${k}`] = 'At most 100 characters'
          const key = `${l.product_id}|${v.toLowerCase()}`
          if (seen.has(key)) e[`items.${i}.mfr_serials.${k}`] = `Serial ${v} is entered twice`
          seen.set(key, true)
        })
      } else if (type === 'batch') {
        const q = Number(l.qty)
        if (!Number.isInteger(q) || q < 1) e[`items.${i}.qty`] = 'Enter a quantity of 1 or more'
      }
    })
    return e
  }

  const onSubmit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return

    const body = {
      manufacturer_id: Number(manufacturerId),
      invoice_no: invoiceNo.trim(),
      invoice_date: invoiceDate,
      notes: notes.trim() || null,
      items: lines.map((l) => {
        const serialized = productType(l.product_id) === 'serialized'
        const serials = serialized ? l.serials.map((s) => s.value.trim()).filter(Boolean) : undefined
        return {
          product_id: Number(l.product_id),
          qty: serialized ? serials.length : Number(l.qty),
          ...(showCost ? { unit_cost: priceOrNull(l.unit_cost) } : {}),
          ...(serialized ? { mfr_serials: serials } : {}),
        }
      }),
    }

    try {
      const res = await createPurchase(body).unwrap()
      const units = res.data.items.reduce((n, i) => n + i.units.length, 0)
      toast.success(units ? `Purchase saved. ${units} unit(s) created.` : 'Purchase saved.')
      navigate(`/purchases/${res.data.id}`)
    } catch (err) {
      if (err?.data?.errors) {
        // The backend keys match (items.0.mfr_serials.2 = line 1's third serial box).
        // Serial indexes skip empty boxes, so map them back to the real box.
        const mapped = {}
        Object.entries(err.data.errors).forEach(([k, v]) => {
          const m = k.match(/^items\.(\d+)\.mfr_serials\.(\d+)$/)
          if (m) {
            const line = lines[Number(m[1])]
            const filledIdx = line?.serials.map((s, n) => (s.value.trim() ? n : -1)).filter((n) => n >= 0)
            mapped[`items.${m[1]}.mfr_serials.${filledIdx?.[Number(m[2])] ?? m[2]}`] = v[0]
          } else {
            mapped[k] = v[0]
          }
        })
        setErrors(mapped)
      }
    }
  }

  const shown = /^(manufacturer_id|invoice_no|invoice_date|notes|items)/
  const general = Object.entries(errors).filter(([k]) => !shown.test(k))

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">New purchase</h1>
        <Link to="/purchases" className="btn btn-secondary">Cancel</Link>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {general.length > 0 && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {general.map(([k, m]) => <p key={k}>{m}</p>)}
          </div>
        )}

        <div className="card grid gap-4 p-5 sm:grid-cols-3">
          <div>
            <label className="label mb-1.5 block">Manufacturer</label>
            <SearchSelect value={manufacturerId} onChange={onSelect('manufacturer', 'manufacturerId', changeManufacturer)} className={`input ${errors.manufacturer_id ? 'input-error' : ''}`}>
              {newOption('manufacturer')}
              <option value="">Choose manufacturer</option>
              {activeManufacturers.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </SearchSelect>
            <Err msg={errors.manufacturer_id} />
          </div>
          <div>
            <label className="label mb-1.5 block">Invoice no</label>
            <input value={invoiceNo} maxLength={50} onChange={(e) => setInvoiceNo(e.target.value)} className={`input ${errors.invoice_no ? 'input-error' : ''}`} />
            <Err msg={errors.invoice_no} />
          </div>
          <div>
            <label className="label mb-1.5 block">Invoice date</label>
            <input type="date" max={today()} value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className={`input ${errors.invoice_date ? 'input-error' : ''}`} />
            <Err msg={errors.invoice_date} />
          </div>
          <div className="sm:col-span-3">
            <label className="label mb-1.5 block">Notes (optional)</label>
            <textarea rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} className="input" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between border-b px-5 py-3">
            <h2 className="font-semibold">Items</h2>
            <span className="text-xs text-slate-500">
              {manufacturerId ? 'Machines: one box per manufacturer serial. Our serial and label are made on save.' : 'Choose the manufacturer first.'}
            </span>
          </div>

          <div className="divide-y">
            {lines.map((l, i) => {
              const type = productType(l.product_id)
              const qty = lineQty(l)
              return (
                <div key={l.key} className="grid gap-3 p-5 md:grid-cols-12">
                  <div className="md:col-span-5">
                    <label className="label mb-1.5 block">Product</label>
                    <SearchSelect
                      value={l.product_id}
                      disabled={!manufacturerId}
                      onChange={onSelect('product', `lines.${i}.product_id`, (v) => patchLine(i, { product_id: v, serials: [newSerial()], qty: '1' }), { manufacturer_id: manufacturerId })}
                      className={`input ${errors[`items.${i}.product_id`] ? 'input-error' : ''}`}
                    >
                      {newOption('product')}
                      <option value="">{manufacturerId ? (products.length ? 'Select product' : 'No active products of this manufacturer') : 'Choose manufacturer first'}</option>
                      {products.map((p) => (
                        <option key={p.value} value={p.value}>{p.label} {p.type === 'batch' ? '(qty)' : ''}</option>
                      ))}
                    </SearchSelect>
                    <Err msg={errors[`items.${i}.product_id`]} />
                    {type && (
                      <span className={`badge mt-2 ${type === 'batch' ? 'badge-purple' : 'badge-blue'}`}>
                        {type === 'batch' ? 'Counted by quantity' : 'One serial per machine'}
                      </span>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="label mb-1.5 block">Qty</label>
                    {type === 'serialized' ? (
                      <div className="input bg-slate-50">{qty}</div>
                    ) : (
                      <input
                        inputMode="numeric"
                        value={l.qty}
                        onChange={(e) => patchLine(i, { qty: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                        className={`input ${errors[`items.${i}.qty`] ? 'input-error' : ''}`}
                      />
                    )}
                    <Err msg={errors[`items.${i}.qty`]} />
                  </div>

                  {showCost && (
                    <div className="md:col-span-2">
                      <label className="label mb-1.5 block">Unit cost (₹)</label>
                      <input
                        inputMode="decimal"
                        placeholder="Not known yet"
                        value={l.unit_cost}
                        onChange={(e) => patchLine(i, { unit_cost: COST_FILTER.fn(e.target.value) })}
                        className={`input ${errors[`items.${i}.unit_cost`] ? 'input-error' : ''}`}
                      />
                      <Err msg={errors[`items.${i}.unit_cost`]} />
                    </div>
                  )}

                  <div className={`${showCost ? 'md:col-span-3' : 'md:col-span-5'} flex items-end justify-between gap-2`}>
                    {showCost && <div className="pb-2 text-sm text-slate-600">{money(qty * (Number(l.unit_cost) || 0))}</div>}
                    <button
                      type="button"
                      onClick={() => setLines((list) => list.filter((_, j) => j !== i))}
                      disabled={lines.length === 1}
                      className="btn btn-secondary btn-sm ml-auto"
                      aria-label="Remove line"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {type === 'serialized' && (
                    <div className="md:col-span-12">
                      <label className="label mb-1.5 block">Manufacturer serial numbers ({qty})</label>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {l.serials.map((s, k) => {
                          const err = errors[`items.${i}.mfr_serials.${k}`]
                          return (
                            <div key={s.key}>
                              <div className="flex gap-1">
                                <span className="flex w-8 shrink-0 items-center justify-center text-xs text-slate-400">{k + 1}.</span>
                                <input
                                  id={`serial-${s.key}`}
                                  value={s.value}
                                  maxLength={100}
                                  placeholder="e.g. SN-10045"
                                  onChange={(e) => patchSerial(i, k, e.target.value.replace(SERIAL_ALLOWED, ''))}
                                  onKeyDown={(e) => {
                                    // The scanner sends Enter: open the next box (do not submit the form)
                                    if (e.key === 'Enter') {
                                      e.preventDefault()
                                      if (s.value.trim() && l.serials.length < MAX_SERIALS) addSerial(i)
                                    }
                                  }}
                                  className={`input font-mono ${err ? 'input-error' : ''}`}
                                />
                                <button type="button" onClick={() => removeSerial(i, k)} className="btn btn-secondary btn-sm" aria-label="Remove serial">
                                  <X size={14} />
                                </button>
                              </div>
                              {err && <p className="mt-1 pl-9 text-xs text-red-600">{err}</p>}
                            </div>
                          )
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => addSerial(i)}
                        disabled={l.serials.length >= MAX_SERIALS}
                        className="btn btn-secondary btn-sm mt-3"
                      >
                        <Plus size={14} /> Add serial
                      </button>
                      <Err msg={errors[`items.${i}.mfr_serials`]} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3">
            <button type="button" onClick={() => setLines((list) => [...list, newLine()])} disabled={!manufacturerId || lines.length >= 100} className="btn btn-secondary btn-sm">
              <Plus size={14} /> Add line
            </button>
            {errors.items && <p className="text-xs text-red-600">{errors.items}</p>}
            {showCost && (
              <p className="text-sm">
                Total: <span className="font-semibold">{money(total)}</span>
                {lines.some((l) => !hasPrice(l.unit_cost)) && (
                  <span className="ml-2 text-xs text-amber-700">Some costs are empty: add them later on the purchase page.</span>
                )}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={isLoading} className="btn btn-primary">
            {isLoading ? 'Saving...' : 'Save purchase'}
          </button>
        </div>
      </form>
    </div>
  )
}
