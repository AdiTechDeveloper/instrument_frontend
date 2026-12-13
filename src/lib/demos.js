// Demo ki state (backend DemoResource.state) ka badge
export const DEMO_STATE = {
  to_dispatch: { label: 'To dispatch', className: 'badge-purple' },
  out_for_delivery: { label: 'Out for delivery', className: 'badge-blue' },
  on_demo: { label: 'On demo', className: 'badge-green' },
  ending_soon: { label: 'Ending soon', className: 'bg-amber-50 text-amber-700' },
  overdue: { label: 'Overdue', className: 'bg-red-50 text-red-700' },
  closed: { label: 'Closed', className: 'badge-gray' },
  cancelled: { label: 'Cancelled', className: 'badge-gray' },
}

export const CLOSE_REASON = {
  returned: 'all returned',
  converted: 'converted to sale',
  transferred: 'transferred',
  cancelled: 'cancelled',
}

// "3 days left" / "Ends today" / "2 days overdue"
export function daysLeftText(days) {
  if (days === null || days === undefined) return ''
  if (days > 1) return `${days} days left`
  if (days === 1) return 'Ends tomorrow'
  if (days === 0) return 'Ends today'
  return `${-days} day${days === -1 ? '' : 's'} overdue`
}

// Har unit line ka natija
export const OUTCOME = {
  out: { label: 'At hospital / out', className: 'badge-blue' },
  returned: { label: 'Returned', className: 'badge-gray' },
  sold: { label: 'Sold', className: 'badge-green' },
  transferred: { label: 'Transferred', className: 'badge-purple' },
  cancelled: { label: 'Cancelled', className: 'badge-gray' },
}

// yyyy-mm-dd + days -> yyyy-mm-dd (timezone se bachne ke liye UTC mein)
export function addDays(date, days) {
  if (!date || !Number.isFinite(days)) return ''
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
