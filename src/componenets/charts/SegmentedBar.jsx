import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import useElementWidth from '../../hooks/useElementWidth'
import { inkOn, percent } from '../../lib/charts'
import { ChartTooltip, SeriesKey } from './ChartCard'

const H = 28

/**
 * A part-to-whole bar (e.g. where our machines are). parts = [{ key, label, value, color, to? }], up to 6.
 * Each part is its own block with a 2px gap; its % inside when there is room; legend (names) below. Name, count, % on hover / focus.
 * Click a block = the list for that status.
 */
export default function SegmentedBar({ parts, unit = 'units' }) {
  const [ref, width] = useElementWidth()
  const [hover, setHover] = useState(null)
  const navigate = useNavigate()
  const total = parts.reduce((s, p) => s + p.value, 0)
  const shown = parts.filter((p) => p.value > 0)
  const gaps = Math.max(0, shown.length - 1) * 2

  const widthOf = (p) => ((width - gaps) * p.value) / (total || 1)
  const blocks = shown.map((p, i) => ({
    ...p,
    x: shown.slice(0, i).reduce((sum, q) => sum + widthOf(q) + 2, 0),
    w: widthOf(p),
    share: percent(p.value, total),
  }))

  return (
    <div>
      <div ref={ref} className="relative min-w-0" onPointerLeave={() => setHover(null)}>
        {total === 0 ? (
          <div className="rounded bg-slate-100 text-center text-xs leading-7 text-slate-500" style={{ height: H }}>No units</div>
        ) : (
          <svg width={width} height={H} role="img" aria-label={blocks.map((b) => `${b.label} ${b.value} (${b.share}%)`).join(', ')} className="block">
            {blocks.map((b) => {
              const text = `${b.share}%`
              const fits = b.w >= text.length * 7 + 12
              return (
                <g
                  key={b.key}
                  tabIndex={0}
                  role="link"
                  aria-label={`${b.label}: ${b.value} ${unit}, ${b.share}%`}
                  onPointerEnter={() => setHover(b.key)}
                  onFocus={() => setHover(b.key)}
                  onBlur={() => setHover(null)}
                  onClick={() => b.to && navigate(b.to)}
                  onKeyDown={(e) => e.key === 'Enter' && b.to && navigate(b.to)}
                  className={b.to ? 'cursor-pointer outline-none' : 'outline-none'}
                >
                  <rect x={b.x} y={0} width={Math.max(1, b.w)} height={H} rx={4} fill={b.color} opacity={hover === null || hover === b.key ? 1 : 0.6} />
                  {fits && (
                    <text x={b.x + 8} y={H / 2} dy="0.35em" fontSize="12" fontWeight="600" fill={inkOn(b.color)}>{text}</text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {hover && (() => {
          const b = blocks.find((k) => k.key === hover)
          return b ? (
            <ChartTooltip x={b.x + b.w / 2} y={H + 4} width={width}>
              <div className="text-sm font-semibold text-slate-900">{b.value} {unit} · {b.share}%</div>
              <div className="text-slate-500">{b.label}{b.to ? ' · click to open' : ''}</div>
            </ChartTooltip>
          ) : null
        })()}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {parts.map((p) => (
          <li key={p.key} className="inline-flex items-center gap-1.5"><SeriesKey color={p.color} shape="box" /> {p.label}</li>
        ))}
      </ul>
    </div>
  )
}
