import { phoneDigits } from '../../lib/inputFilters'

/** Tick the numbers to send to, untick the ones not wanted, and add any other mobile number. State: hooks/usePhonePicker. */
export default function PhonePicker({ picker, id, legend = 'Send to', emptyText = 'No mobile number saved. Add one below.' }) {
  const { contacts, extra, setExtra, toggle, addExtra, error } = picker

  return (
    <div className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="label mb-1.5 block">{legend}</legend>
        {contacts.length === 0 && <p className="text-sm text-slate-500">{emptyText}</p>}
        {contacts.map((c) => (
          <label key={c.phone} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={c.checked} onChange={() => toggle(c.phone)} />
            <span className="font-medium text-slate-900">{c.phone}</span>
            <span className="text-slate-500">· {c.label}</span>
          </label>
        ))}
      </fieldset>

      <div>
        <label htmlFor={id} className="label mb-1.5 block">Another number</label>
        <div className="flex gap-2">
          <input
            id={id}
            value={extra}
            inputMode="numeric"
            onChange={(e) => setExtra(phoneDigits(e.target.value))}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addExtra() } }}
            placeholder="10-digit mobile"
            className="input"
          />
          <button type="button" onClick={addExtra} className="btn btn-secondary">Add</button>
        </div>
        {error && <p className="mt-1 text-sm text-red-600" role="alert">{error}</p>}
      </div>
    </div>
  )
}
