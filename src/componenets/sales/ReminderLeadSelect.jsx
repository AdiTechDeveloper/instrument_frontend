import { useState } from 'react'
import SearchSelect from '../ui/SearchSelect'

const PRESETS = [7, 15, 30, 60, 90]
const MONTHS = { 30: '1 month', 60: '2 months', 90: '3 months' }

/**
 * "Warranty expiry reminder": how many days before the warranty / AMC ends the hospital gets the message
 * (WhatsApp) and our team is reminded. Presets 7 / 15 / 30 / 60 / 90 days or a custom number of days.
 */
export default function ReminderLeadSelect({ value, onChange, error }) {
  const [customMode, setCustomMode] = useState(false)
  const custom = customMode || !PRESETS.includes(Number(value))

  return (
    <div>
      <label className="label mb-1.5 block" htmlFor="reminder-lead">Warranty expiry reminder</label>
      <div className="flex gap-2">
        <SearchSelect
          id="reminder-lead"
          value={custom ? 'custom' : String(Number(value))}
          onChange={(e) => {
            if (e.target.value === 'custom') return setCustomMode(true)
            setCustomMode(false)
            onChange(e.target.value)
          }}
          className="input"
        >
          {PRESETS.map((d) => (
            <option key={d} value={d}>{d} days{MONTHS[d] ? ` (${MONTHS[d]})` : ''} before</option>
          ))}
          <option value="custom">Custom (days)</option>
        </SearchSelect>
        {custom && (
          <input
            inputMode="numeric"
            aria-label="Days before the end"
            placeholder="Days"
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 3))}
            className={`input w-24 ${error ? 'input-error' : ''}`}
          />
        )}
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      <p className="mt-1 text-xs text-slate-500">
        The hospital gets one WhatsApp message this many days before the warranty ends (or the AMC, if it has one). Our team is reminded too.
      </p>
    </div>
  )
}
