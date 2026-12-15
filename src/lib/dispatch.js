// Kis movement type mein unit kis status se uthayi (pickup) ja sakti hai. Backend PickupService::COLLECTABLE jaisa.
export const COLLECTABLE_FROM = {
  demo: ['on_demo'],
  standby: ['on_standby'],
  emergency: ['on_emergency'],
  repair_out: ['with_vendor'],
  return: ['sold', 'repaired_delivered'],
  // Repair job: machines booked at the customer (pehle pickup, phir repair)
  repair_in: ['sold', 'repaired_delivered', 'at_customer'],
}

// Dispatch ka status label: delivery mein "Out for delivery / Delivered", pickup mein "Pickup pending / Collected"
export function dispatchStatusLabel(d) {
  if (d.status === 'cancelled') return 'Cancelled'
  if (d.status === 'delivered') return d.direction === 'deliver' ? 'Delivered' : 'Collected'
  if (d.direction === 'deliver') return 'Out for delivery'
  return 'Pickup pending'
}

export const DISPATCH_STATUS_CLASS = {
  pending: 'bg-amber-50 text-amber-700',
  in_transit: 'bg-sky-50 text-sky-700',
  delivered: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-slate-100 text-slate-600',
}
