import { useState } from 'react'
import { Link } from 'react-router-dom'

import { SERIES } from '../../lib/charts'

/**
 * Sabse bade pehle: har row ka naam, ek patli bar (ek hi rang) aur bar ke sire par value.
 * rows = [{ key, label, value, text, tip?, to? }]: text = sire par likhi value, tip = hover par extra jaankari.
 */
export default function RankedBars({ rows, color = SERIES[0], empty = 'Nothing in this period.' }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(0, ...rows.map((r) => r.value))
  if (!rows.length || max === 0) return <p className="py-6 text-center text-sm text-slate-500">{empty}</p>

  return (
    <ul className="space-y-3" onPointerLeave={() => setHover(null)}>
      {rows.map((r) => {
        const pct = Math.max(1.5, (r.value / max) * 100)
        const name = r.to ? (
          <Link to={r.to} className="truncate text-slate-700 hover:underline">{r.label}</Link>
        ) : (
          <span className="truncate text-slate-700">{r.label}</span>
        )
        return (
          <li
            key={r.key}
            className="relative"
            tabIndex={0}
            onPointerEnter={() => setHover(r.key)}
            onFocus={() => setHover(r.key)}
            onBlur={() => setHover(null)}
            aria-label={`${r.label}: ${r.text}${r.tip ? `, ${r.tip}` : ''}`}
          >
            <div className="mb-1 flex min-w-0 text-sm">{name}</div>
            <div className="flex items-center gap-2">
              <div className="h-3 flex-1">
                <div
                  className="h-3 rounded-r transition-opacity"
                  style={{ width: `${pct}%`, background: color, opacity: hover === null || hover === r.key ? 1 : 0.55 }}
                />
              </div>
              <span className="w-20 shrink-0 text-right text-sm font-semibold tabular-nums text-slate-900">{r.text}</span>
            </div>
            {hover === r.key && r.tip && (
              <div role="status" className="pointer-events-none absolute right-0 top-0 z-10 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 shadow-lg">
                {r.tip}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
