import { CalendarDays, RotateCcw } from 'lucide-react'
import { formatDate } from '../../lib/download'
import { spreadVisitDates } from '../../lib/sales'

/**
 * The office types the AMC service visit dates. value null = evenly spaced (automatic);
 * changing any date makes the whole list the value. "Spread evenly" goes back to automatic.
 */
export default function VisitDatesInput({ from, to, count, value, onChange, error, doneCount = 0 }) {
  if (!from || !to || !(count > 0)) return null
  const auto = spreadVisitDates(from, to, count)
  const dates = value && value.length === count ? value : auto
  // Still evenly spaced: do not show "your dates"
  const typed = dates.some((d, i) => d !== auto[i])

  const setAt = (i, d) => onChange(dates.map((x, j) => (j === i ? d : x)))

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <CalendarDays size={15} aria-hidden="true" /> AMC visit dates
          <span className="text-xs font-normal text-slate-500">
            {formatDate(from)} – {formatDate(to)} · {typed ? 'your dates' : 'spread evenly, change any date'}
          </span>
        </div>
        {typed && (
          <button type="button" onClick={() => onChange(null)} className="btn btn-secondary btn-sm">
            <RotateCcw size={13} /> Spread evenly
          </button>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {dates.map((d, i) => (
          <label key={i} className="block">
            <span className="mb-1 block text-xs text-slate-500">
              Visit {i + 1}{i < doneCount ? ' (done)' : ''}
            </span>
            <input type="date" min={from} max={to} value={d} onChange={(e) => setAt(i, e.target.value)} className={`input ${error ? 'input-error' : ''}`} />
          </label>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  )
}
