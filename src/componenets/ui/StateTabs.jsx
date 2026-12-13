// List pages ke upar ke tabs (Active / Overdue / Closed ...). value '' = All.
export default function StateTabs({ tabs, value, onChange }) {
  return (
    <div className="mb-3 flex flex-wrap gap-1 border-b">
      {tabs.map((t) => (
        <button
          key={t.key || 'all'}
          onClick={() => onChange(t.key)}
          className={`-mb-px border-b-2 px-4 py-2 text-sm ${value === t.key ? 'border-blue-600 font-medium text-blue-700' : 'border-transparent text-slate-600 hover:text-slate-900'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
