import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight } from 'lucide-react'

import { useGetDashboardOutQuery } from '../../../features/reports/reportsApi'
import { formatDate } from '../../lib/download'
import { STATUS } from '../../lib/charts'
import Modal from '../ui/Modal'

const KINDS = [
  { key: 'all', label: 'All' },
  { key: 'demo', label: 'On demo' },
  { key: 'standby', label: 'On standby' },
  { key: 'emergency', label: 'On emergency' },
  { key: 'vendor', label: 'At vendor' },
]

// Which machines are out right now (from the dashboard's "Machines out" and overdue boxes), overdue first.
export default function MachinesOutModal({ initialKind = 'all', initialOverdue = false, onClose }) {
  const [kind, setKind] = useState(initialKind)
  const [overdueOnly, setOverdueOnly] = useState(initialOverdue)
  const [search, setSearch] = useState('')
  const { data, isLoading, isError, refetch } = useGetDashboardOutQuery()
  const all = data?.data ?? []

  const term = search.trim().toLowerCase()
  const rows = all.filter((r) => (kind === 'all' || r.kind === kind)
    && (!overdueOnly || r.overdue)
    && (!term || [r.serial_no, r.mfr_serial_no, r.product, r.place].some((v) => v?.toLowerCase().includes(term))))
  const count = (k) => all.filter((r) => (k === 'all' || r.kind === k) && (!overdueOnly || r.overdue)).length

  return (
    <Modal title="Machines out right now" size="xl" onClose={onClose}>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Where">
          {KINDS.map((k) => (
            <button
              key={k.key}
              type="button"
              onClick={() => setKind(k.key)}
              aria-pressed={kind === k.key}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${kind === k.key ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}
            >
              {k.label} ({count(k.key)})
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search serial, product or hospital" className="input sm:max-w-xs" aria-label="Search" />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} /> Only overdue
          </label>
        </div>

        {isLoading && <p className="text-sm text-slate-500">Loading...</p>}
        {isError && <p className="text-sm text-red-600">Could not load the list. <button type="button" onClick={refetch} className="font-medium underline">Retry</button></p>}
        {!isLoading && !isError && rows.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No machine here.</p>}

        {rows.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Machine</th>
                  <th className="px-3 py-2 font-medium">Where</th>
                  <th className="px-3 py-2 font-medium">Out since</th>
                  <th className="px-3 py-2 font-medium">Expected back</th>
                  <th className="px-3 py-2"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={`${r.movement_id}-${r.unit_id}`} className="align-top">
                    <td className="px-3 py-2">
                      <Link to={`/units/${r.unit_id}`} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">{r.serial_no}</Link>
                      <div className="text-xs text-slate-500">{r.product}{r.customer_machine ? ' · customer machine' : ''}</div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="text-slate-800">{r.place ?? '-'}</div>
                      <div className="text-xs text-slate-500">{r.kind_label}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-700">{r.since ? formatDate(r.since) : '-'}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {r.expected_return_date ? formatDate(r.expected_return_date) : <span className="text-slate-400">Not set</span>}
                      {r.overdue && (
                        <div className="mt-0.5 flex items-center gap-1 text-xs font-semibold" style={{ color: STATUS.critical }}>
                          <AlertTriangle size={12} aria-hidden /> {r.days_late} day{r.days_late === 1 ? '' : 's'} late
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Link to={r.link} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-brand-700 hover:underline">
                        Open <ArrowRight size={12} aria-hidden />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && <p className="text-xs text-slate-500">{rows.length} machine{rows.length === 1 ? '' : 's'}. "Open" goes to the demo / standby / emergency / vendor repair.</p>}
      </div>
    </Modal>
  )
}
