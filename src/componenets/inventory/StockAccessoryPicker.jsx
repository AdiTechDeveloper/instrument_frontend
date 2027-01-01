import { useMemo } from 'react'
import { Plus, X } from 'lucide-react'

import { useGetBatchStocksQuery } from '../../../features/inventory/inventoryApi'
import { addScannedPack, removeScannedPack } from '../../lib/accessories'
import PackScanInput, { PackCodes } from './PackScanInput'
import SearchSelect from '../ui/SearchSelect'

// Digits and one dot only, up to 2 decimals
const priceInput = (v) => {
  const [whole, dec] = v.replace(/[^\d.]/g, '').split('.')
  return dec === undefined ? whole.slice(0, 8) : `${whole.slice(0, 8)}.${dec.slice(0, 2)}`
}

const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

/**
 * Accessories from our stock without serials (pedal, cable, lens...) with qty, for a demo / standby / emergency.
 * They leave stock on save; when they come back the office counts them with "Count accessories back".
 * Each pack has its own QR label: a scanned pack joins its accessory's line (those packs go; the rest are the oldest).
 * value: [{ key, product_id, qty, unit_price?, pack_codes? }]. errors: server / form errors, keys `${field}.${i}.product_id|qty|unit_price`.
 * withPrice: price per piece (before GST) for the demo proforma.
 */
export default function StockAccessoryPicker({
  value,
  onChange,
  errors = {},
  field = 'accessories',
  hint = 'Taken out of stock on save; counted back when they return.',
  withPrice = false,
}) {
  const { data } = useGetBatchStocksQuery({ per_page: 100 })
  const stock = useMemo(
    () => (data?.data ?? []).filter((s) => s.product.is_active).map((s) => ({ ...s, id: String(s.product.id) })),
    [data]
  )
  const patch = (i, p) => onChange(value.map((l, j) => (j === i ? { ...l, ...p } : l)))

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="label">Accessories from stock (optional)</span>
        <span className="text-xs text-slate-500">{hint}</span>
      </div>
      <PackScanInput
        hint="Optional: scan the packs that go. Without a scan the oldest packs in stock go."
        onPack={(pack) => {
          const next = addScannedPack(value, pack, withPrice ? { unit_price: '' } : {})
          if (typeof next === 'string') return next
          if (next.length > 30) return 'At most 30 accessories.'
          onChange(next)
        }}
      />
      {value.map((a, i) => {
        const onHand = stock.find((s) => s.id === String(a.product_id))?.qty_on_hand
        return (
          <div key={a.key} className="grid grid-cols-12 items-start gap-2">
            <div className={withPrice ? 'col-span-12 sm:col-span-5' : 'col-span-7'}>
              <SearchSelect
                value={a.product_id}
                onChange={(e) => patch(i, { product_id: e.target.value, pack_codes: [] })}
                className={`input ${errors[`${field}.${i}.product_id`] ? 'input-error' : ''}`}
              >
                <option value="">Select accessory</option>
                {stock.map((s) => (
                  <option key={s.id} value={s.id} disabled={s.qty_on_hand < 1}>
                    {s.product.name} — {s.qty_on_hand} in stock
                  </option>
                ))}
              </SearchSelect>
              <Err msg={errors[`${field}.${i}.product_id`]} />
              <PackCodes codes={a.pack_codes} onRemove={(c) => onChange(removeScannedPack(value, i, c))} />
              <Err msg={errors[`${field}.${i}.pack_codes`]} />
            </div>
            <div className={withPrice ? 'col-span-4 sm:col-span-2' : 'col-span-3'}>
              <input
                inputMode="numeric"
                value={a.qty}
                placeholder="Qty"
                onChange={(e) => patch(i, { qty: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                className={`input ${errors[`${field}.${i}.qty`] ? 'input-error' : ''}`}
              />
              {onHand !== undefined && <p className="mt-1 text-xs text-slate-500">{onHand} in stock</p>}
              <Err msg={errors[`${field}.${i}.qty`]} />
            </div>
            {withPrice && (
              <div className="col-span-6 sm:col-span-3">
                <input
                  inputMode="decimal"
                  value={a.unit_price ?? ''}
                  placeholder="₹ per piece"
                  aria-label="Proforma price per piece, before GST"
                  onChange={(e) => patch(i, { unit_price: priceInput(e.target.value) })}
                  className={`input ${errors[`${field}.${i}.unit_price`] ? 'input-error' : ''}`}
                />
                <p className="mt-1 text-xs text-slate-500">Price / piece, before GST (empty = later)</p>
                <Err msg={errors[`${field}.${i}.unit_price`]} />
              </div>
            )}
            <div className="col-span-2">
              <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="btn btn-secondary btn-sm" aria-label="Remove accessory">
                <X size={14} />
              </button>
            </div>
          </div>
        )
      })}
      <button
        type="button"
        onClick={() => onChange([...value, { key: crypto.randomUUID(), product_id: '', qty: '1', ...(withPrice ? { unit_price: '' } : {}) }])}
        disabled={value.length >= 30 || stock.length === 0}
        className="btn btn-secondary btn-sm"
      >
        <Plus size={14} /> Add accessory
      </button>
      {stock.length === 0 && <p className="text-xs text-slate-500">No accessories in stock.</p>}
    </div>
  )
}
