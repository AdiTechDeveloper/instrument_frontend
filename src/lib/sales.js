// Sale delivery state badge (backend SaleResource.delivery)
export const DELIVERY_BADGE = {
  to_dispatch: { label: 'To dispatch', className: 'badge-purple' },
  out_for_delivery: { label: 'Out for delivery', className: 'badge-blue' },
  delivered: { label: 'Delivered', className: 'badge-green' },
  cancelled: { label: 'Cancelled', className: 'badge-gray' },
}

// AMC works like the warranty: choose months from the dropdown (or Custom). '' = No AMC.
export const AMC_CHOICES = [3, 6, 9, 12, 24]
export const amcMonthsOf = (l) => (l.amc_choice === 'custom' ? Number(l.amc_months || 0) : Number(l.amc_choice || 0))

// ---- Dates (YYYY-MM-DD strings, UTC maths so the time zone never shifts a day). Same maths as the backend.
const DAY = 86400000
const toTime = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const toISO = (t) => new Date(t).toISOString().slice(0, 10)

/** Today's date (local), YYYY-MM-DD */
export const todayISO = () => new Date().toLocaleDateString('en-CA')

export const addDays = (s, n) => toISO(toTime(s) + n * DAY)

/** Carbon addMonthsNoOverflow: 31 Jan + 1 month = 28/29 Feb */
export function addMonthsNoOverflow(s, months) {
  const [y, m, d] = s.split('-').map(Number)
  const total = m - 1 + months
  const ny = y + Math.floor(total / 12)
  const nm = ((total % 12) + 12) % 12
  const lastDay = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate()
  return toISO(Date.UTC(ny, nm, Math.min(d, lastDay)))
}

/** Last day of a period: start + months - 1 day (12 months from 12 Dec 2026 = 11 Dec 2027) */
export const periodEnd = (start, months) => addDays(addMonthsNoOverflow(start, months), -1)

/** AMC visits evenly spaced: visit i in the middle of its share (backend AmcSchedule::spread) */
export function spreadVisitDates(from, to, count) {
  if (!from || !to || !(count > 0)) return []
  const days = (toTime(to) - toTime(from)) / DAY + 1
  return Array.from({ length: count }, (_, i) => addDays(from, Math.round(((i + 0.5) * days) / count)))
}

/** Check typed visit dates: every visit has a date, inside the AMC, no two on one day. '' = fine */
export function visitDatesError(dates, from, to) {
  if (dates.some((d) => !d)) return 'Enter a date for every visit.'
  if (dates.some((d) => d < from || d > to)) return `Visit dates must be inside the AMC (${from} to ${to}).`
  if (new Set(dates).size !== dates.length) return 'Two visits are on the same date.'
  return ''
}

/**
 * The new period on renewal (same as the backend's AmcService::renew): from the day after the current end if it is
 * still running (or ended yesterday), otherwise from today.
 */
export function renewFrom(end, today = todayISO()) {
  return end && end >= addDays(today, -1) ? addDays(end, 1) : today
}

/** Warranty expiry reminder lead (days before the end) on a sale form: 1 to 365 whole days. */
export const reminderLeadError = (days) => {
  const n = Number(days)
  return Number.isInteger(n) && n >= 1 && n <= 365 ? null : 'Enter 1 to 365 days'
}
