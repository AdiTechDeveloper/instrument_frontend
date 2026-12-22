import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useGetStandbyCasesQuery } from '../../features/service/serviceApi'
import Pagination from '../componenets/ui/Pagination'
import StateTabs from '../componenets/ui/StateTabs'
import { formatDate } from '../lib/download'

const TABS = [
  { key: 'open', label: 'Open' },
  { key: 'closed', label: 'Closed' },
  { key: '', label: 'All' },
]

export default function StandbyPage() {
  const { can } = usePermission()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? 'open'
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebounce(search, 400)
  const { data, isLoading, isFetching, isError, refetch } = useGetStandbyCasesQuery({
    page, per_page: 15, status: status || undefined, search: debounced || undefined,
  })
  const rows = data?.data ?? []

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Standby cases</h1>
        {can('standby.create') && <Link to="/standby/new" className="btn btn-primary">New standby case</Link>}
      </div>
      <StateTabs tabs={TABS} value={status} onChange={(k) => (setParams(k === 'open' ? {} : { status: k }), setPage(1))} />

      <div className="card">
        <div className="border-b p-4">
          <input value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} maxLength={100} placeholder="Hospital, product or serial (customer or standby unit)" className="input max-w-sm" />
        </div>
        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">Customer machine</th>
                <th className="px-4 py-3">Standby unit now</th>
                <th className="px-4 py-3">Opened</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>}
              {isError && (
                <tr><td colSpan={5} className="px-4 py-8 text-center"><p className="text-red-600">Could not load standby cases.</p><button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button></td></tr>
              )}
              {!isLoading && !isError && rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">No standby cases here.</td></tr>}
              {rows.map((c) => {
                const overdue = c.chain.some((m) => m.is_overdue)
                return (
                  <tr key={c.id} className="border-t">
                    <td className="px-4 py-3">
                      <Link to={`/standby/${c.id}`} className="link-action">{c.hospital?.name}</Link>
                      <div className="text-xs text-slate-500">Case #{c.id}</div>
                    </td>
                    <td className="px-4 py-3">
                      {c.customer_unit ? (
                        <>
                          <span className="font-mono">{c.customer_unit.serial_no}</span>
                          <div className="text-xs text-slate-500">{c.customer_unit.product} · {c.customer_unit.status.label}</div>
                        </>
                      ) : (
                        <>
                          <span className="badge bg-amber-50 text-amber-700">Not identified yet</span>
                          <div className="text-xs text-slate-500">{[c.machine_to_identify?.product, c.machine_to_identify?.description].filter(Boolean).join(' · ')}</div>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {c.out_units.length ? (
                        <span className="font-mono">{c.out_units.map((u) => u.serial_no).join(', ')}</span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                      {c.chain.length > 1 && <div className="text-xs text-slate-500">{c.chain.length} standby sends</div>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(c.opened_at)}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${c.status === 'open' ? 'badge-blue' : 'badge-gray'}`}>{c.status}</span>
                      {overdue && <span className="badge ml-1 bg-red-50 text-red-700">Overdue</span>}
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
