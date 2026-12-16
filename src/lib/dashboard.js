// Dashboard: the period (by day / by month), its labels, and each user's own layout (which boxes, in what order).
import { addDays, todayISO } from './sales'

const pad = (n) => String(n).padStart(2, '0')
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`
const parts = (s) => s.split('-').map(Number)
const monthStart = (s, back = 0) => {
  const [y, m] = parts(s)
  const d = new Date(Date.UTC(y, m - 1 - back, 1))
  return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
}
const monthEnd = (s) => {
  const [y, m] = parts(s)
  const d = new Date(Date.UTC(y, m, 0))
  return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}
/** Number of days (both ends included) */
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1

// Quick periods. range(today) -> [from, to]
export const PRESETS = [
  { key: 'today', label: 'Today', range: (t) => [t, t] },
  { key: 'yesterday', label: 'Yesterday', range: (t) => [addDays(t, -1), addDays(t, -1)] },
  { key: '7d', label: '7 days', range: (t) => [addDays(t, -6), t] },
  { key: '30d', label: '30 days', range: (t) => [addDays(t, -29), t] },
  { key: 'this_month', label: 'This month', range: (t) => [monthStart(t), t] },
  { key: 'last_month', label: 'Last month', range: (t) => [monthStart(t, 1), monthEnd(monthStart(t, 1))] },
  { key: '3m', label: '3 months', range: (t) => [monthStart(t, 2), t] },
  { key: '12m', label: '12 months', range: (t) => [monthStart(t, 11), t] },
  // Financial year: from 1 April
  { key: 'fy', label: 'This FY', range: (t) => { const [y, m] = parts(t); return [iso(m >= 4 ? y : y - 1, 4, 1), t] } },
]
export const DEFAULT_PRESET = '30d'
export const MAX_DAYS = 731

export function presetRange(key, today = todayISO()) {
  return (PRESETS.find((p) => p.key === key) ?? PRESETS.find((p) => p.key === DEFAULT_PRESET)).range(today)
}

/** Which preset from / to matches (chip highlight), else null = custom */
export function presetOf(from, to, today = todayISO()) {
  return PRESETS.find((p) => { const [f, t] = p.range(today); return f === from && t === to })?.key ?? null
}

/** '2026-11' -> ['2026-11-01', '2026-11-30'] (current month: up to today) */
export function monthRange(key, today = todayISO()) {
  const f = `${key}-01`
  const t = monthEnd(f)
  return [f, t > today ? today : t]
}

/** Are the URL's from / to valid? (format, not after today, up to 2 years) */
export function validPeriod(from, to, today = todayISO()) {
  const ok = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '') && !Number.isNaN(Date.parse(s))
  return ok(from) && ok(to) && from <= to && to <= today && daysBetween(from, to) <= MAX_DAYS
}

/** The same number of days back / forward (never after today). dir = -1 / +1 */
export function shiftPeriod(from, to, dir, today = todayISO()) {
  const n = daysBetween(from, to)
  // A whole month (1st to last day): the previous / next whole month
  if (from === monthStart(from) && to === monthEnd(from)) {
    const f = dir < 0 ? monthStart(from, 1) : monthStart(addDays(to, 1))
    const t = monthEnd(f)
    return f > today ? null : [f, t > today ? today : t]
  }
  const f = addDays(from, dir * n)
  const t = addDays(to, dir * n)
  if (f > today) return null
  return [f, t > today ? today : t]
}

const DAY_FMT = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const LONG_FMT = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const utc = (s) => new Date(`${s}T00:00:00Z`)

/** '2026-12-12' -> '12' (first day / the 1st of a month -> '1 Dec') */
export function dayLabel(key, first = false) {
  const d = utc(key)
  return first || d.getUTCDate() === 1 ? DAY_FMT.format(d) : String(d.getUTCDate())
}
/** '2026-12-12' -> 'Sat, 12 Dec 2026' */
export const dayLong = (key) => LONG_FMT.format(utc(key))

/** Period name: one day, or "6 Dec – 12 Dec 2026" */
export function periodText(from, to) {
  if (from === to) return dayLong(from)
  const sameYear = from.slice(0, 4) === to.slice(0, 4)
  return `${sameYear ? DAY_FMT.format(utc(from)) : LONG_FMT.format(utc(from)).replace(/^\w+, /, '')} – ${LONG_FMT.format(utc(to)).replace(/^\w+, /, '')}`
}

/** % change from the previous period: null = nothing to compare (both 0), 'new' = it was 0 */
export function change(now, before) {
  const a = Number(now) || 0
  const b = Number(before) || 0
  if (b === 0) return a === 0 ? null : 'new'
  return Math.round(((a - b) / b) * 100)
}

// ---- Layout: which boxes show, in what order (per user, in this browser)
export const WIDGETS = [
  { id: 'my_work', label: 'My work' },
  { id: 'attention', label: 'Needs attention' },
  { id: 'summary', label: 'Period summary (vs before)' },
  { id: 'sales', label: 'Sales chart' },
  { id: 'activity', label: 'Day-by-day activity' },
  { id: 'breakdown', label: 'Top hospitals, products, demo to sale' },
  { id: 'recent', label: 'Latest machine movements' },
  { id: 'machines', label: 'Our machines' },
  { id: 'repairs', label: 'Repairs chart' },
  { id: 'out_free', label: 'Out with hospitals (free)' },
  { id: 'low_stock', label: 'Accessories to reorder' },
]
const DEFAULT_LAYOUT = { order: WIDGETS.map((w) => w.id), hidden: [] }
const layoutKey = (userId) => `dashboard-layout:${userId ?? 'me'}`

export function loadLayout(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(layoutKey(userId)) ?? 'null')
    if (!saved?.order) return DEFAULT_LAYOUT
    const known = WIDGETS.map((w) => w.id)
    // New boxes (added later) go last; drop removed ones
    const order = [...saved.order.filter((id) => known.includes(id)), ...known.filter((id) => !saved.order.includes(id))]
    return { order, hidden: (saved.hidden ?? []).filter((id) => known.includes(id)) }
  } catch {
    return DEFAULT_LAYOUT
  }
}

export function saveLayout(userId, layout) {
  try {
    localStorage.setItem(layoutKey(userId), JSON.stringify(layout))
  } catch {
    // storage blocked: only for this visit
  }
}

export const defaultLayout = () => DEFAULT_LAYOUT
