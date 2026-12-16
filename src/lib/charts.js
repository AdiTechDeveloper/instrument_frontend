// Chart colours and helpers (dashboard). Colours from the dataviz reference palette, validated on both the light (#ffffff)
// and dark (#0f172a) surfaces, as CSS variables in index.css (--series-*, --chart-*); charts follow the theme.
// Categorical slots in this order (the order is the colour-blind safety). In light mode orange / aqua / yellow / magenta
// have contrast below 3:1, so every chart keeps a legend + "Table" view.

export const SERIES = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--series-${n})`)

// Text inside a fill: white, near-black only on yellow
export const INK_ON = { 'var(--series-4)': '#0b0b0b' }
export const inkOn = (color) => INK_ON[color] ?? '#ffffff'

export const CHROME = {
  text: 'var(--chart-text)', // primary ink
  muted: 'var(--chart-muted)', // axis, legend, subtitle
  grid: 'var(--chart-grid)', // hairline
  axis: 'var(--chart-axis)', // baseline
  surface: 'var(--chart-surface)',
  track: 'var(--chart-track)', // blue ramp: meter track
  trackCritical: 'var(--chart-track-critical)',
  up: 'var(--delta-up)',
  down: 'var(--delta-down)',
}

export const STATUS = { good: '#0aac23', warning: '#fbb315', serious: '#f18a59', critical: '#dc3c3d' }

/** 4-5 clean ticks from 0 to max (1, 2, 5 x 10^n steps) */
export function niceTicks(max, count = 4) {
  if (!(max > 0)) return [0, 1]
  const raw = max / count
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow
  const ticks = []
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(Number(v.toFixed(6)))
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step)
  return ticks
}

const compactFmt = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })
const fullFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

/** Axis ticks: under 10,000 in full (2,500), above that compact (1.2L, 3Cr) */
export const tickText = (v) => (Math.abs(v) < 10000 ? fullFmt.format(v) : compactFmt.format(v))
export const rupeesCompact = (v) => `₹${compactFmt.format(Number(v) || 0)}`
export const countText = (v) => fullFmt.format(Number(v) || 0)

/** '2026-07' -> 'Jul' (with the year in January or on the first month: "Jan 27") */
export function monthLabel(key, withYear = false) {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1, 1))
  const name = d.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' })
  return withYear || m === 1 ? `${name} ${String(y).slice(2)}` : name
}

/** '2026-07' -> 'July 2026' (tooltip / table) */
export function monthLong(key) {
  const [y, m] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0)
