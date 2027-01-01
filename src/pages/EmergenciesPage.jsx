import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import { useGetEmergenciesQuery } from '../../features/service/serviceApi'
import Pagination from '../componenets/ui/Pagination'
import StateTabs from '../componenets/ui/StateTabs'
import { formatDate } from '../lib/download'
import { daysLeftText } from '../lib/demos'
import { EMERGENCY_STATE } from '../lib/service'
import SearchSelect from '../componenets/ui/SearchSelect'

const TABS = [
  { key: 'active', label: 'Active' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'closed', label: 'Closed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: '', label: 'All' },
]

export default function EmergenciesPage() {
  const { can } = usePermission()
  const [params, setParams] = useSearchParams()
  const state = params.get('state') ?? 'active'
  const [search, setSearch] = useState('')
  const [hospitalId, setHospitalId] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebounce(search, 400)

  const { data: hospitals } = useGetHospitalOptionsQuery()
  const { data, isLoading, isFetching, isError, refetch } = useGetEmergenciesQuery({
    page, per_page: 15, state: state || undefined, search: debounced || undefined, hospital_id: hospitalId || undefined,
  })
  const rows = data?.data ?? []

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Emergencies</h1>
        {can('emergencies.create') && <Link to="/emergencies/new" className="btn btn-primary">New emergency</Link>}
      </div>
      <StateTabs tabs={TABS} value={state} onChange={(k) => (setParams(k === 'active' ? {} : { state: k }), setPage(1))} />

      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <input value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} maxLength={100} placeholder="Hospital, reason, product or serial" className="input max-w-xs" />
          <SearchSelect value={hospitalId} onChange={(e) => (setHospitalId(e.target.value), setPage(1))} className="input w-auto max-w-xs">
            <option value="">All hospitals</option>
            {(hospitals?.data ?? []).map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
          </SearchSelect>
        </div>
        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Units</th>
                <th className="px-4 py-3">Expected back</th>
                <th className="px-4 py-3">State</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>}
              {isError && (
                <tr><td colSpan={5} className="px-4 py-8 text-center"><p className="text-red-600">Could not load emergencies.</p><button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button></td></tr>
              )}
              {!isLoading && !isError && rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">No emergencies here.</td></tr>}
              {rows.map((e) => {
                const badge = EMERGENCY_STATE[e.state]
                return (
                  <tr key={e.id} className="border-t">
                    <td className="px-4 py-3">
                      <Link to={`/emergencies/${e.id}`} className="link-action">{e.hospital?.name}</Link>
                      {e.is_urgent && <span className="badge ml-2 bg-red-50 text-red-700">Urgent</span>}
                      <div className="text-xs text-slate-500">#{e.id}{e.doctor ? ` · ${e.doctor.name}` : ''}</div>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-slate-600" title={e.reason}>{e.reason}</td>
                    <td className="px-4 py-3 text-slate-600">{e.status === 'open' ? `${e.units_out} of ${e.units_count} out` : e.units_count}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(e.end_date)}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${badge.className}`}>{badge.label}</span>
                      {e.days_left !== null && <div className="mt-1 text-xs text-slate-500">{daysLeftText(e.days_left)}</div>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <Pagination meta={data?.meta} onPageChange={setPage} />
      </div>
    </div>
  )
}
