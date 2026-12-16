// Charts ke colors aur helpers (dashboard). Colors dataviz reference palette se, light surface (#ffffff) par validated:
// categorical slots isi order mein (order hi colorblind-safety hai). Orange / aqua / yellow / magenta ka contrast 3:1 se kam
// hai, isliye har chart ke saath legend + "Table" view rehta hai.

export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']

// Fill ke andar likha text: white, sirf yellow par near-black
export const INK_ON = { '#f2a600': '#0b0b0b' }
export const inkOn = (color) => INK_ON[color] ?? '#ffffff'

export const CHROME = {
  text: '#0f172a', // slate-900
  muted: '#64748b', // slate-500 (axis, legend, subtitle)
  grid: '#e2e8f0', // slate-200 hairline
  axis: '#cbd5e1', // slate-300 baseline
  surface: '#ffffff',
  track: '#cce3fd', // blue ramp step 100: meter track
}

export const STATUS = { good: '#0aac23', warning: '#fbb315', serious: '#f18a59', critical: '#dc3c3d' }

/** 0 se max tak 4-5 saaf ticks (1, 2, 5 x 10^n steps) */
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

/** Axis ticks: 10,000 se kam poora (2,500), uske upar compact (1.2L, 3Cr) */
export const tickText = (v) => (Math.abs(v) < 10000 ? fullFmt.format(v) : compactFmt.format(v))
export const rupeesCompact = (v) => `₹${compactFmt.format(Number(v) || 0)}`
export const countText = (v) => fullFmt.format(Number(v) || 0)

/** '2026-07' -> 'Jul' (January ya pehle mahine par saal bhi: "Jan 27") */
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
