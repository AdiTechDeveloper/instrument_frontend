import { useMemo } from 'react'
import { Plus, X } from 'lucide-react'

import { useGetBatchStocksQuery } from '../../../features/inventory/inventoryApi'

const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

/**
 * Hamare stock ki bina-serial accessories (pedal, cable, lens...) qty ke saath, demo / standby / emergency ke liye.
 * Save par stock se nikalti hain; wapas aane par office "Count accessories back" se ginta hai.
 * value: [{ key, product_id, qty }]. errors: server / form errors, keys `${field}.${i}.product_id|qty`.
 */
export default function StockAccessoryPicker({ value, onChange, errors = {}, field = 'accessories', hint = 'Taken out of stock on save; counted back when they return.' }) {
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
      {value.map((a, i) => {
        const onHand = stock.find((s) => s.id === String(a.product_id))?.qty_on_hand
        return (
          <div key={a.key} className="grid grid-cols-12 items-start gap-2">
            <div className="col-span-7">
              <select
                value={a.product_id}
                onChange={(e) => patch(i, { product_id: e.target.value })}
                className={`input ${errors[`${field}.${i}.product_id`] ? 'input-error' : ''}`}
              >
                <option value="">Select accessory</option>
                {stock.map((s) => (
                  <option key={s.id} value={s.id} disabled={s.qty_on_hand < 1}>
                    {s.product.name} — {s.qty_on_hand} in stock
                  </option>
                ))}
              </select>
              <Err msg={errors[`${field}.${i}.product_id`]} />
            </div>
            <div className="col-span-3">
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
        onClick={() => onChange([...value, { key: crypto.randomUUID(), product_id: '', qty: '1' }])}
        disabled={value.length >= 30 || stock.length === 0}
        className="btn btn-secondary btn-sm"
      >
        <Plus size={14} /> Add accessory
      </button>
      {stock.length === 0 && <p className="text-xs text-slate-500">No accessories in stock.</p>}
    </div>
  )
}
