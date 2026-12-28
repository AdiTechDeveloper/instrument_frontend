import { Link } from 'react-router-dom'

// Dashboard part 1: the inward / outward icon tiles (which ones and where they go: hooks/useQuickLinks).
export default function QuickLinks({ groups }) {
  return (
    <div className={`grid gap-3 ${groups.length > 1 ? 'lg:grid-cols-[2fr_5fr]' : ''}`}>
      {groups.map((g) => (
        <div key={g.key} className="card p-4">
          <div className="mb-3 flex items-center gap-2">
            <g.icon size={16} className="text-slate-500" aria-hidden />
            <h3 className="text-sm font-semibold text-slate-800">{g.title}</h3>
            <span className="text-xs text-slate-500">· {g.hint}</span>
          </div>
          <div className={`grid gap-2 ${g.links.length > 5 ? 'grid-cols-3 sm:grid-cols-4 xl:grid-cols-7' : g.links.length > 2 ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-2'}`}>
            {g.links.map((l) => (
              <div key={l.label} className="flex flex-col items-center">
                <Link
                  to={l.to}
                  title={l.action}
                  className="group flex w-full flex-col items-center gap-2 rounded-xl border border-slate-200 px-2 py-3 text-center transition hover:border-brand-500 hover:bg-brand-50"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-700 transition group-hover:bg-white">
                    <l.icon size={22} aria-hidden />
                  </span>
                  <span className="text-sm font-medium text-slate-800">{l.label}</span>
                </Link>
                {l.showList && (
                  <Link to={l.list} className="mt-1 text-[11px] text-slate-500 hover:text-brand-700 hover:underline">View all</Link>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
