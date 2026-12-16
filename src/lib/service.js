// M8 badges: vendor repair, standby case, emergency (from the backend Resource's "state" / status)

export const VENDOR_REPAIR_STATE = {
  to_send: { label: 'To send', className: 'badge-purple' },
  at_vendor: { label: 'At vendor', className: 'badge-blue' },
  overdue: { label: 'Overdue', className: 'bg-red-50 text-red-700' },
  closed: { label: 'Closed', className: 'badge-gray' },
  cancelled: { label: 'Cancelled', className: 'badge-gray' },
}

export const EMERGENCY_STATE = {
  to_dispatch: { label: 'To dispatch', className: 'badge-purple' },
  out_for_delivery: { label: 'Out for delivery', className: 'badge-blue' },
  on_emergency: { label: 'At hospital', className: 'badge-green' },
  overdue: { label: 'Overdue', className: 'bg-red-50 text-red-700' },
  returning: { label: 'Collected · coming back', className: 'badge-blue' },
  count_back: { label: 'Count accessories', className: 'bg-amber-50 text-amber-700' },
  closed: { label: 'Closed', className: 'badge-gray' },
  cancelled: { label: 'Cancelled', className: 'badge-gray' },
}

export const VENDOR_OUTCOME = {
  repaired: { label: 'Repaired', className: 'badge-green' },
  not_repaired: { label: 'Not repaired', className: 'bg-red-50 text-red-700' },
  cancelled: { label: 'Cancelled', className: 'badge-gray' },
}
