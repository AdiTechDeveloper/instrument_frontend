import { Link } from 'react-router-dom'

/**
 * One meter per row: name, bar (filled part / whole) and figure. rows = [{ key, label, value, max, text, to? }].
 * fill = colour of the filled part, track = a light step of the same colour. If it means a status, also pass an icon + label (statusLabel).
 */
export default function MeterList({ rows, fill, track, statusIcon = null, statusLabel = '' }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const pct = r.max > 0 ? Math.min(100, (r.value / r.max) * 100) : 0
        return (
          <li key={r.key} className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[minmax(0,12rem)_1fr_7rem] sm:gap-3">
            <span className="truncate text-sm text-slate-700">
              {r.to ? <Link to={r.to} className="hover:underline">{r.label}</Link> : r.label}
            </span>
            <div className="h-2 rounded-full" style={{ background: track }} role="meter" aria-valuenow={r.value} aria-valuemin={0} aria-valuemax={r.max} aria-label={r.label}>
              <div className="h-2 rounded-full" style={{ width: `${pct}%`, background: fill }} />
            </div>
            <span className="inline-flex items-center justify-end gap-1 text-sm tabular-nums text-slate-900">
              {statusIcon}
              <span className="font-semibold">{r.text}</span>
              {statusLabel && <span className="text-xs text-slate-500">{statusLabel}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
