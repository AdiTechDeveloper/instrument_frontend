import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import { useGetDemosQuery } from '../../features/demos/demosApi'
import Pagination from '../componenets/ui/Pagination'
import { formatDate, money } from '../lib/download'
import { DEMO_STATE, daysLeftText } from '../lib/demos'
import SearchSelect from '../componenets/ui/SearchSelect'

const TABS = [
  { key: 'active', label: 'Active' },
  { key: 'ending_soon', label: 'Ending soon' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'closed', label: 'Closed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: '', label: 'All' },
]

export default function DemosPage() {
  const { can } = usePermission()
  const showPrices = can('prices.view')
  const [params, setParams] = useSearchParams()
  const state = params.get('state') ?? 'active'

  const [search, setSearch] = useState('')
  const [hospitalId, setHospitalId] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(search, 400)

  const { data: hospitals } = useGetHospitalOptionsQuery()
  const { data, isLoading, isFetching, isError, refetch } = useGetDemosQuery({
    page,
    per_page: 15,
    state: state || undefined,
    search: debouncedSearch || undefined,
    hospital_id: hospitalId || undefined,
  })

  const rows = data?.data ?? []
  const colSpan = showPrices ? 6 : 5

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Demos</h1>
        {can('demos.create') && showPrices && <Link to="/demos/new" className="btn btn-primary">New demo</Link>}
      </div>

      <div className="mb-3 flex flex-wrap gap-1 border-b">
        {TABS.map((t) => (
          <button
            key={t.key || 'all'}
            onClick={() => (setParams(t.key === 'active' ? {} : { state: t.key }), setPage(1))}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${state === t.key ? 'border-blue-600 font-medium text-blue-700' : 'border-transparent text-slate-600 hover:text-slate-900'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <input
            value={search}
            onChange={(e) => (setSearch(e.target.value), setPage(1))}
            maxLength={100}
            placeholder="Hospital, doctor, proforma no, product or serial"
            className="input max-w-xs"
          />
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
                <th className="px-4 py-3">Units</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Proforma</th>
                {showPrices && <th className="px-4 py-3 text-right">Value</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>}
              {isError && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center">
                    <p className="text-red-600">Could not load demos.</p>
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
                  </td>
                </tr>
              )}
              {!isLoading && !isError && rows.length === 0 && (
                <tr><td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">No demos here.</td></tr>
              )}
              {rows.map((d) => {
                const badge = DEMO_STATE[d.state]
                return (
                  <tr key={d.id} className="border-t">
                    <td className="px-4 py-3">
                      <Link to={`/demos/${d.id}`} className="link-action">{d.hospital?.name ?? `Demo #${d.id}`}</Link>
                      <div className="text-xs text-slate-500">
                        #{d.id}{d.doctor ? ` · ${d.doctor.name}` : ''}{d.hospital?.city ? ` · ${d.hospital.city}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {d.status === 'open' ? `${d.units_out} of ${d.units_count} out` : `${d.units_count}`}
                      <div className="text-xs text-slate-500">{d.items.filter((i) => i.unit).map((i) => i.unit.serial_no).slice(0, 2).join(', ')}{d.units_count > 2 ? '…' : ''}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {formatDate(d.start_date)} – {formatDate(d.end_date)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge ${badge.className}`}>{badge.label}</span>
                      {d.days_left !== null && <div className="mt-1 text-xs text-slate-500">{daysLeftText(d.days_left)}</div>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-sm">{d.proforma?.number ?? '-'}</td>
                    {showPrices && <td className="whitespace-nowrap px-4 py-3 text-right">{money(d.proforma?.total)}</td>}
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
