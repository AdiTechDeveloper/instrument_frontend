import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useGetRepairsQuery } from '../../features/inventory/inventoryApi'
import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import Pagination from '../componenets/ui/Pagination'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import { formatDate } from '../lib/download'
import SearchSelect from '../componenets/ui/SearchSelect'

const EMPTY = { search: '', status: '', hospital_id: '', standby_needed: '' }

export default function RepairsPage() {
  const { can } = usePermission()
  const [params] = useSearchParams()
  const [filters, setFilters] = useState(() => ({ ...EMPTY, status: params.get('status') ?? '' }))
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(filters.search, 400)
  const { data: hospitals } = useGetHospitalOptionsQuery()

  const { data, isLoading, isFetching, isError, refetch } = useGetRepairsQuery({
    page,
    per_page: 15,
    search: debouncedSearch || undefined,
    status: filters.status || undefined,
    hospital_id: filters.hospital_id || undefined,
    standby_needed: filters.standby_needed || undefined,
  })

  const setFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }))
    setPage(1)
  }

  const rows = data?.data ?? []
  const hasFilters = Object.values(filters).some(Boolean)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Repairs</h1>
        {can('repairs.create') && (
          <Link to="/repairs/new" className="btn btn-primary">Repair-in</Link>
        )}
      </div>

      <div className="card">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <input
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            maxLength={100}
            placeholder="Search product, serial or hospital"
            className="input max-w-xs"
          />
          <SearchSelect value={filters.hospital_id} onChange={(e) => setFilter('hospital_id', e.target.value)} className="input w-auto">
            <option value="">All hospitals</option>
            {(hospitals?.data ?? []).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </SearchSelect>
          <SearchSelect value={filters.status} onChange={(e) => setFilter('status', e.target.value)} className="input w-auto">
            <option value="">Open and closed</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </SearchSelect>
          <SearchSelect value={filters.standby_needed} onChange={(e) => setFilter('standby_needed', e.target.value)} className="input w-auto">
            <option value="">Standby: any</option>
            <option value="true">Standby needed</option>
            <option value="false">No standby</option>
          </SearchSelect>
          {hasFilters && (
            <button onClick={() => (setFilters(EMPTY), setPage(1))} className="btn btn-secondary btn-sm">Clear filters</button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="px-4 py-3">Received</th>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">Machine</th>
                <th className="px-4 py-3">Complaint</th>
                <th className="px-4 py-3">Unit status</th>
                <th className="px-4 py-3">Standby</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
              )}
              {isError && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center">
                    <p className="text-red-600">Could not load repairs.</p>
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
                  </td>
                </tr>
              )}
              {!isLoading && !isError && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                    {hasFilters ? 'No repairs match your filters.' : 'No repairs yet.'}
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="whitespace-nowrap px-4 py-3">
                    <Link to={`/repairs/${r.id}`} className="link-action">#{r.id}</Link>
                    <div className="text-xs text-slate-500">{formatDate(r.start_date)}</div>
                  </td>
                  <td className="px-4 py-3">{r.hospital?.name}</td>
                  <td className="px-4 py-3">
                    {r.unit ? (
                      <>
                        <div className="font-mono">{r.unit.serial_no}</div>
                        <div className="text-xs text-slate-500">{r.unit.product}</div>
                      </>
                    ) : (
                      // Booked before we knew the machine
                      <div className="text-xs text-slate-500">{[r.machines?.[0]?.product, r.machines?.[0]?.description].filter(Boolean).join(' · ')}</div>
                    )}
                    {r.machines?.length > 1 && <div className="text-xs text-slate-500">+{r.machines.length - 1} more</div>}
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 text-slate-600" title={r.problem}>{r.problem}</td>
                  <td className="px-4 py-3">
                    {r.unit ? <UnitStatusBadge status={r.unit.status} /> : r.status === 'open' && <span className="badge bg-amber-50 text-amber-700">To identify</span>}
                  </td>
                  <td className="px-4 py-3">
                    {r.standby_needed ? <span className="badge bg-amber-50 text-amber-700">Needed</span> : <span className="text-slate-400">-</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination meta={data?.meta} onPageChange={setPage} />
      </div>
    </div>
  )
}
