import { Plus, X } from 'lucide-react'

/**
 * Customer ki machine ke saath aayi cheezein (power cable, pedal, cover...): naam + qty ki list.
 * Machine ke saath vendor jaati hain aur wapas customer ko; challan par chhapti hain. Stock se kuch nahi hota.
 * value: [{ key, name, qty }]
 */
export default function AccessoryListInput({ value, onChange, label = 'Accessories with the machine (optional)' }) {
  const patch = (i, p) => onChange(value.map((l, j) => (j === i ? { ...l, ...p } : l)))
  return (
    <div className="space-y-2">
      <span className="label block">{label}</span>
      {value.map((a, i) => (
        <div key={a.key} className="flex gap-2">
          <input
            value={a.name}
            maxLength={100}
            placeholder="e.g. Power cable"
            onChange={(e) => patch(i, { name: e.target.value })}
            className="input"
          />
          <input
            value={a.qty}
            inputMode="numeric"
            onChange={(e) => patch(i, { qty: e.target.value.replace(/\D/g, '').slice(0, 3) })}
            className="input w-20"
            aria-label="Quantity"
          />
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="btn btn-secondary btn-sm" aria-label="Remove">
            <X size={14} />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...value, { key: crypto.randomUUID(), name: '', qty: '1' }])}
        disabled={value.length >= 20}
        className="btn btn-secondary btn-sm"
      >
        <Plus size={14} /> Add accessory
      </button>
    </div>
  )
}
