import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, RefreshCw, Truck, Undo2 } from 'lucide-react'

import { useGetMyJobsQuery } from '../../features/dispatch/dispatchApi'
import { jobUnits } from '../lib/dispatch'

const TABS = [
  { key: 'todo', label: 'To do' },
  { key: 'done', label: 'Done today' },
]

const place = (d) => d.movement?.hospital?.name ?? d.movement?.vendor ?? '-'

// Staff phone page: a short list. Tap a job to open it on its own screen (MyJobPage).
export default function MyJobsPage() {
  const { data, isLoading, isFetching, isError, refetch } = useGetMyJobsQuery(undefined, { refetchOnFocus: true })
  const [tab, setTab] = useState('todo')

  const jobs = data?.data ?? []
  const lists = {
    todo: jobs.filter((j) => j.status === 'pending' || j.status === 'in_transit'),
    done: jobs.filter((j) => j.status === 'delivered'),
  }
  // Same place together, delivery before pickup (one trip)
  const shown = [...lists[tab]].sort((a, b) => place(a).localeCompare(place(b)) || (a.direction === b.direction ? a.id - b.id : a.direction === 'deliver' ? -1 : 1))

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="page-title">My jobs</h1>
        <button onClick={refetch} disabled={isFetching} className="btn btn-secondary btn-sm" aria-label="Refresh">
          <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-2 py-2.5 font-medium ${tab === t.key ? 'bg-white shadow-sm' : 'text-slate-600'}`}
          >
            {t.label} <span className="text-sm text-slate-400">{lists[t.key].length}</span>
          </button>
        ))}
      </div>

      {isLoading && <p className="text-slate-500">Loading...</p>}
      {isError && (
        <div className="card p-4">
          <p className="text-red-600">Could not load your jobs.</p>
          <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
        </div>
      )}
      {!isLoading && !isError && shown.length === 0 && (
        <div className="card p-6 text-center text-slate-500">{tab === 'done' ? 'Nothing done today yet.' : 'No jobs for you.'}</div>
      )}

      <ul className="space-y-2">
        {shown.map((d) => {
          const pickup = d.direction === 'pickup'
          const n = jobUnits(d).length + (d.movement?.to_identify?.length ?? 0)
          return (
            <li key={d.id}>
              <Link to={`/my-jobs/${d.id}`} className="flex items-center gap-3 rounded-xl border bg-white p-4 active:bg-slate-50">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${pickup ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {pickup ? <Undo2 size={22} /> : <Truck size={22} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{pickup ? 'Pick up' : 'Deliver'}</span>
                  <span className="block truncate text-slate-600">{place(d)}</span>
                  <span className="block text-sm text-slate-400">{n} machine{n === 1 ? '' : 's'}{tab === 'done' ? ' · done' : ''}</span>
                </span>
                <ChevronRight size={22} className="shrink-0 text-slate-400" />
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
