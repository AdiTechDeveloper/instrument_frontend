import { useState } from 'react'

import useElementWidth from '../../hooks/useElementWidth'
import { CHROME, SERIES, niceTicks, tickText } from '../../lib/charts'
import { ChartTooltip } from './ChartCard'

const PLOT_H = 180
const AXIS_H = 24
const LEFT = 44
const TOP = 18

/** Column with a 4px round top and a flat bottom (on the baseline) */
function columnPath(x, y, w, h) {
  const r = Math.min(4, w / 2, h)
  if (h <= 0) return ''
  return `M${x},${y + h} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h} Z`
}

/**
 * Column chart of one series (e.g. sales by day / month). data = [{ key, label, value, tip }]: tip = tooltip / label text.
 * The last column shows its value; the others on hover / focus in a tooltip, and in the Table view.
 * Many columns (30 days): x-axis names on every second / third column, as space allows. onSelect(d): column click / Enter.
 */
export default function ColumnChart({ data, color = SERIES[0], valueText = tickText, name = 'Value', highlightLast = true, onSelect, selectHint = 'open' }) {
  const [ref, width] = useElementWidth()
  const [hover, setHover] = useState(null)
  const max = Math.max(0, ...data.map((d) => d.value))
  const ticks = niceTicks(max)
  const top = ticks[ticks.length - 1] || 1
  const plotW = width - LEFT - 8
  const band = plotW / Math.max(1, data.length)
  const barW = Math.min(24, band * 0.6)
  const yOf = (v) => TOP + PLOT_H - (v / top) * PLOT_H
  const last = data.length - 1
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(plotW / 46))))

  return (
    <div ref={ref} className="relative min-w-0" onPointerLeave={() => setHover(null)}>
      <svg width={width} height={TOP + PLOT_H + AXIS_H} role="img" aria-label={name} className="block">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={width - 8} y1={yOf(t)} y2={yOf(t)} stroke={t === 0 ? CHROME.axis : CHROME.grid} strokeWidth="1" />
            <text x={LEFT - 6} y={yOf(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={CHROME.muted} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {tickText(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = LEFT + band * i + band / 2
          const h = (d.value / top) * PLOT_H
          const active = hover === i
          return (
            <g key={d.key}>
              <path d={columnPath(cx - barW / 2, TOP + PLOT_H - h, barW, h)} fill={color} opacity={hover === null || active ? 1 : 0.55} />
              {/* Hover / focus area: the whole band, bigger than the column */}
              <rect
                x={LEFT + band * i}
                y={TOP}
                width={band}
                height={PLOT_H}
                fill="transparent"
                tabIndex={0}
                aria-label={`${d.long ?? d.label}: ${d.tip ?? valueText(d.value)}${onSelect ? `. Press Enter to ${selectHint}.` : ''}`}
                role={onSelect ? 'button' : undefined}
                onPointerEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={onSelect ? () => onSelect(d) : undefined}
                onKeyDown={onSelect ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(d)) : undefined}
                className={`${onSelect ? 'cursor-pointer' : 'cursor-default'} outline-none focus-visible:fill-slate-100/40`}
              />
              {(i % labelEvery === 0) && (
                <text x={cx} y={TOP + PLOT_H + 16} textAnchor="middle" fontSize="11" fill={CHROME.muted}>{d.label}</text>
              )}
              {highlightLast && i === last && d.value > 0 && (
                <text x={cx} y={TOP + PLOT_H - h - 6} textAnchor="middle" fontSize="11" fontWeight="600" fill={CHROME.text}>
                  {valueText(d.value)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {hover !== null && data[hover] && (
        <ChartTooltip x={LEFT + band * hover + band / 2} y={yOf(data[hover].value)} width={width}>
          <div className="text-sm font-semibold text-slate-900">{data[hover].tip ?? valueText(data[hover].value)}</div>
          <div className="text-slate-500">{data[hover].long ?? data[hover].label}</div>
          {onSelect && <div className="mt-0.5 text-[11px] text-slate-400">Click to {selectHint}</div>}
        </ChartTooltip>
      )}
    </div>
  )
}
