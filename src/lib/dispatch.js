// For each movement type, the unit statuses it can be picked up from. Same as the backend's PickupService::COLLECTABLE.
export const COLLECTABLE_FROM = {
  demo: ['on_demo'],
  standby: ['on_standby'],
  emergency: ['on_emergency'],
  repair_out: ['with_vendor'],
  // at_customer: the old machine of a direct exchange (buyback), collected from the hospital
  return: ['sold', 'repaired_delivered', 'at_customer'],
  // Repair job: machines booked at the customer (pickup first, then repair)
  repair_in: ['sold', 'repaired_delivered', 'at_customer'],
}

// Dispatch status label: "Out for delivery / Delivered" for a delivery, "Pickup pending / Collected" for a pickup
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

// Movement types where the customer can bring the machine to the office: "Customer brought it back: scan" (MovementDispatches)
export const RECEIVE_BY_SCAN_TYPES = ['demo', 'emergency', 'standby']

/** Machines of this movement that are still with the customer or on the way back (received = back in stock). */
export function receivableRows(movement) {
  const out = COLLECTABLE_FROM[movement.type.value] ?? []
  return movement.items.filter((i) => i.unit && (out.includes(i.unit.status.value) || i.unit.status.value === 'pickup_in_transit'))
}

/** Machines of the movement a pickup can take: on its list and already collected, or still at the hospital / vendor. */
export const pickupChoices = (d) => {
  const out = COLLECTABLE_FROM[d.movement?.type?.value] ?? []
  return (d.movement?.units ?? []).filter(
    (u) => !u.returned && (out.includes(u.status.value) || (u.status.value === 'pickup_in_transit' && d.unit_ids?.includes(u.id))),
  )
}

/** Machines a job is about: its own list, or every machine of the movement not back yet. */
export const jobUnits = (d) => (d.movement?.units ?? []).filter((u) => (d.unit_ids ? d.unit_ids.includes(u.id) : !u.returned))
