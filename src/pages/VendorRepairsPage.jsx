import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useGetVendorOptionsQuery } from '../../features/vendors/vendorsApi'
import { useGetVendorRepairsQuery } from '../../features/service/serviceApi'
import Pagination from '../componenets/ui/Pagination'
import StateTabs from '../componenets/ui/StateTabs'
import { formatDate } from '../lib/download'
import { daysLeftText } from '../lib/demos'
import { VENDOR_REPAIR_STATE } from '../lib/service'
import SearchSelect from '../componenets/ui/SearchSelect'

const TABS = [
  { key: 'open', label: 'Open' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'closed', label: 'Closed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: '', label: 'All' },
]

export default function VendorRepairsPage() {
  const { can } = usePermission()
  const [params, setParams] = useSearchParams()
  const state = params.get('state') ?? 'open'
  const [search, setSearch] = useState('')
  const [vendorId, setVendorId] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebounce(search, 400)

  const { data: vendors } = useGetVendorOptionsQuery()
  const { data, isLoading, isFetching, isError, refetch } = useGetVendorRepairsQuery({
    page, per_page: 15, state: state || undefined, search: debounced || undefined, vendor_id: vendorId || undefined,
  })
  const rows = data?.data ?? []

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Vendor repairs</h1>
        {can('repairs.create') && <Link to="/vendor-repairs/new" className="btn btn-primary">Send to vendor</Link>}
      </div>
      <StateTabs tabs={TABS} value={state} onChange={(k) => (setParams(k === 'open' ? {} : { state: k }), setPage(1))} />

      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <input value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} maxLength={100} placeholder="Vendor alias, product or serial" className="input max-w-xs" />
          <SearchSelect value={vendorId} onChange={(e) => (setVendorId(e.target.value), setPage(1))} className="input w-auto max-w-xs">
            <option value="">All vendors</option>
            {(vendors?.data ?? []).map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
          </SearchSelect>
        </div>
        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Units</th>
                <th className="px-4 py-3">Sent</th>
                <th className="px-4 py-3">Expected back</th>
                <th className="px-4 py-3">State</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>}
              {isError && (
                <tr><td colSpan={5} className="px-4 py-8 text-center"><p className="text-red-600">Could not load vendor repairs.</p><button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button></td></tr>
              )}
              {!isLoading && !isError && rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">Nothing here.</td></tr>}
              {rows.map((r) => {
                const badge = VENDOR_REPAIR_STATE[r.state]
                return (
                  <tr key={r.id} className="border-t">
                    <td className="px-4 py-3">
                      <Link to={`/vendor-repairs/${r.id}`} className="link-action">{r.vendor?.alias_name}</Link>
                      <div className="text-xs text-slate-500">#{r.id}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {r.items.map((i) => i.unit?.serial_no).join(', ')}
                      {r.items.some((i) => i.unit?.ownership === 'customer') && <span className="badge badge-purple ml-2">Customer</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(r.start_date)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(r.expected_return_date)}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${badge.className}`}>{badge.label}</span>
                      {r.days_left !== null && r.state !== 'to_send' && <div className="mt-1 text-xs text-slate-500">{daysLeftText(r.days_left)}</div>}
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
