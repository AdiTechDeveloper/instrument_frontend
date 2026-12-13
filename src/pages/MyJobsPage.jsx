import { useState } from 'react'
import { RefreshCw } from 'lucide-react'

import { useGetMyJobsQuery } from '../../features/dispatch/dispatchApi'
import DispatchCard from '../componenets/dispatch/DispatchCard'

const TABS = [
  { key: 'deliver', label: 'Deliveries' },
  { key: 'pickup', label: 'Pickups' },
  { key: 'done', label: 'Done today' },
]

// Staff ka mobile page: mujhe assign hui deliveries aur pickups. Hospital par OTP lo, photo daalo, collect karo.
export default function MyJobsPage() {
  const { data, isLoading, isFetching, isError, refetch } = useGetMyJobsQuery(undefined, { refetchOnFocus: true })
  const [tab, setTab] = useState('deliver')

  const jobs = data?.data ?? []
  const open = jobs.filter((j) => j.status === 'pending' || j.status === 'in_transit')
  const lists = {
    deliver: open.filter((j) => j.direction === 'deliver'),
    pickup: open.filter((j) => j.direction === 'pickup'),
    done: jobs.filter((j) => j.status === 'delivered'),
  }
  const shown = lists[tab]

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="page-title">My jobs</h1>
        <button onClick={refetch} disabled={isFetching} className="btn btn-secondary btn-sm" aria-label="Refresh">
          <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-2 py-2 text-sm font-medium ${tab === t.key ? 'bg-white shadow-sm' : 'text-slate-600'}`}
          >
            {t.label} <span className="text-xs text-slate-400">{lists[t.key].length}</span>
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
        <div className="card p-6 text-center text-slate-500">
          {tab === 'done' ? 'Nothing finished today yet.' : 'No jobs assigned to you.'}
        </div>
      )}

      <div className="space-y-3">
        {shown.map((d) => (
          <DispatchCard key={d.id} dispatch={d} mobile />
        ))}
      </div>
    </div>
  )
}
