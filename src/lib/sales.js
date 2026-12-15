// Sale ki delivery state (backend SaleResource.delivery) ka badge
export const DELIVERY_BADGE = {
  to_dispatch: { label: 'To dispatch', className: 'badge-purple' },
  out_for_delivery: { label: 'Out for delivery', className: 'badge-blue' },
  delivered: { label: 'Delivered', className: 'badge-green' },
  cancelled: { label: 'Cancelled', className: 'badge-gray' },
}

// AMC bhi warranty jaisa: dropdown se months chuno (ya Custom). '' = No AMC.
export const AMC_CHOICES = [3, 6, 9, 12, 24]
export const amcMonthsOf = (l) => (l.amc_choice === 'custom' ? Number(l.amc_months || 0) : Number(l.amc_choice || 0))
