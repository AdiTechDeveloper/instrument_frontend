export default function StatusBadge({ active }) {
  return (
    <span className={`badge ${active ? 'badge-green' : 'badge-gray'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}