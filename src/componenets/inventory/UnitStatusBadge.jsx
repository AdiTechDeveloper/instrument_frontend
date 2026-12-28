// Unit status colours. The value comes from the backend's UnitStatus enum.
const COLORS = {
  in_stock: 'bg-emerald-50 text-emerald-700',
  reserved: 'bg-amber-50 text-amber-700',
  out_for_delivery: 'bg-sky-50 text-sky-700',
  sold: 'bg-slate-100 text-slate-700',
  on_demo: 'bg-violet-50 text-violet-700',
  on_standby: 'bg-fuchsia-50 text-fuchsia-700',
  on_emergency: 'bg-red-50 text-red-700',
  with_vendor: 'bg-rose-50 text-rose-700',
  under_repair: 'bg-orange-50 text-orange-700',
  repaired_delivered: 'bg-slate-100 text-slate-700',
  at_customer: 'bg-sky-50 text-sky-700',
  scrapped: 'bg-slate-200 text-slate-600',
  pickup_in_transit: 'bg-indigo-50 text-indigo-700',
  returned: 'bg-teal-50 text-teal-700',
}

export default function UnitStatusBadge({ status }) {
  if (!status) return null
  return <span className={`badge ${COLORS[status.value] ?? 'badge-gray'}`}>{status.label}</span>
}
