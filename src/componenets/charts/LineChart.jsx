import { useState } from 'react'

import useElementWidth from '../../hooks/useElementWidth'
import { CHROME, niceTicks, tickText } from '../../lib/charts'
import { ChartTooltip, SeriesKey } from './ChartCard'

const PLOT_H = 170
const AXIS_H = 24
const LEFT = 36
const TOP = 12
const RIGHT_LABELS = 86

/**
 * Kai series ki line chart (jaise repair jobs aaye vs poore hue). labels = x-axis ke naam, long = tooltip ke naam,
 * series = [{ key, name, color, values: [..] }]. Pointer jis mahine par ho, wahan crosshair + sab series ki value.
 * Line ke aakhir mein naam + value, agar dono labels door hon; warna sirf legend (upar) se pehchaan.
 */
export default function LineChart({ labels, long = labels, series }) {
  const [ref, width] = useElementWidth()
  const [hover, setHover] = useState(null)
  const n = labels.length
  const max = Math.max(0, ...series.flatMap((s) => s.values))
  const ticks = niceTicks(max)
  const top = ticks[ticks.length - 1] || 1
  const plotW = width - LEFT - RIGHT_LABELS
  const xOf = (i) => LEFT + (n <= 1 ? plotW / 2 : (plotW * i) / (n - 1))
  const yOf = (v) => TOP + PLOT_H - (v / top) * PLOT_H

  // Aakhri points ke labels: takraate hon (14px se kam faasla) to nahi dikhate
  const ends = series.map((s) => yOf(s.values[n - 1] ?? 0))
  const endLabels = ends.every((y, i) => ends.every((o, j) => i === j || Math.abs(y - o) >= 14))

  const pick = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - box.left
    const i = n <= 1 ? 0 : Math.round(((x - LEFT) / plotW) * (n - 1))
    setHover(Math.min(n - 1, Math.max(0, i)))
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-slate-600">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5"><SeriesKey color={s.color} /> {s.name}</span>
        ))}
      </div>
      <div ref={ref} className="relative min-w-0">
        <svg
          width={width}
          height={TOP + PLOT_H + AXIS_H}
          role="img"
          aria-label={series.map((s) => `${s.name}: ${s.values.join(', ')}`).join('. ')}
          className="block touch-none"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setHover(null)}
          tabIndex={0}
          onFocus={() => setHover(n - 1)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? n - 1) - 1))
            if (e.key === 'ArrowRight') setHover((h) => Math.min(n - 1, (h ?? 0) + 1))
          }}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={LEFT} x2={LEFT + plotW} y1={yOf(t)} y2={yOf(t)} stroke={t === 0 ? CHROME.axis : CHROME.grid} strokeWidth="1" />
              <text x={LEFT - 6} y={yOf(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={CHROME.muted} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {tickText(t)}
              </text>
            </g>
          ))}
          {labels.map((l, i) => (
            <text key={l + i} x={xOf(i)} y={TOP + PLOT_H + 16} textAnchor="middle" fontSize="11" fill={CHROME.muted}>{l}</text>
          ))}
          {hover !== null && <line x1={xOf(hover)} x2={xOf(hover)} y1={TOP} y2={TOP + PLOT_H} stroke={CHROME.axis} strokeWidth="1" />}
          {series.map((s) => (
            <g key={s.key}>
              <polyline
                points={s.values.map((v, i) => `${xOf(i)},${yOf(v)}`).join(' ')}
                fill="none"
                stroke={s.color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {/* Aakhri point, aur hover wala point: 8px dot, 2px white ring */}
              {[n - 1, hover].filter((i, k, a) => i !== null && a.indexOf(i) === k).map((i) => (
                <circle key={i} cx={xOf(i)} cy={yOf(s.values[i] ?? 0)} r="4" fill={s.color} stroke={CHROME.surface} strokeWidth="2" />
              ))}
              {endLabels && (
                <text x={xOf(n - 1) + 9} y={yOf(s.values[n - 1] ?? 0)} dy="0.32em" fontSize="11" fill={CHROME.text}>
                  <tspan fontWeight="600">{tickText(s.values[n - 1] ?? 0)}</tspan>
                  <tspan fill={CHROME.muted}> {s.name}</tspan>
                </text>
              )}
            </g>
          ))}
        </svg>
        {hover !== null && (
          <ChartTooltip x={xOf(hover)} y={TOP + 10} width={width}>
            <div className="mb-1 text-slate-500">{long[hover]}</div>
            {series.map((s) => (
              <div key={s.key} className="flex items-center gap-2">
                <SeriesKey color={s.color} />
                <span className="font-semibold text-slate-900 tabular-nums">{tickText(s.values[hover] ?? 0)}</span>
                <span className="text-slate-500">{s.name}</span>
              </div>
            ))}
          </ChartTooltip>
        )}
      </div>
    </div>
  )
}
