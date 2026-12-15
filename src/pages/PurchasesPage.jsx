import { useState } from 'react'
import { Link } from 'react-router-dom'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useGetPurchasesQuery } from '../../features/inventory/inventoryApi'
import Pagination from '../componenets/ui/Pagination'
import { formatDate, money } from '../lib/download'

export default function PurchasesPage() {
  const { can } = usePermission()
  const showCost = can('prices.view')

  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(search, 400)

  const { data, isLoading, isFetching, isError, refetch } = useGetPurchasesQuery({
    page,
    per_page: 15,
    search: debouncedSearch || undefined,
    from: from || undefined,
    to: to || undefined,
  })

  const rows = data?.data ?? []
  const colSpan = showCost ? 6 : 5
  const hasFilters = Boolean(search || from || to)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Purchases</h1>
        {can('purchases.create') && (
          <Link to="/purchases/new" className="btn btn-primary">
            New purchase
          </Link>
        )}
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            maxLength={100}
            placeholder="Search manufacturer or invoice no"
            className="input max-w-xs"
          />
          <label className="flex items-center gap-2 text-sm text-slate-600">
            From
            <input type="date" value={from} onChange={(e) => (setFrom(e.target.value), setPage(1))} className="input w-auto" />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            To
            <input type="date" value={to} onChange={(e) => (setTo(e.target.value), setPage(1))} className="input w-auto" />
          </label>
          {hasFilters && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSearch('')
                setFrom('')
                setTo('')
                setPage(1)
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="px-4 py-3">Invoice date</th>
                <th className="px-4 py-3">Manufacturer</th>
                <th className="px-4 py-3">Invoice no</th>
                <th className="px-4 py-3">Lines / qty</th>
                {showCost && <th className="px-4 py-3 text-right">Total cost</th>}
                <th className="px-4 py-3">Entered by</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">Loading...</td>
                </tr>
              )}
              {isError && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center">
                    <p className="text-red-600">Could not load purchases.</p>
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
                  </td>
                </tr>
              )}
              {!isLoading && !isError && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">
                    {hasFilters ? 'No purchases match your filters.' : 'No purchases yet.'}
                  </td>
                </tr>
              )}
              {rows.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(p.invoice_date)}</td>
                  <td className="px-4 py-3">
                    <Link to={`/purchases/${p.id}`} className="link-action">{p.manufacturer?.name ?? p.supplier_name}</Link>
                  </td>
                  <td className="px-4 py-3">{p.invoice_no}</td>
                  <td className="px-4 py-3">
                    {p.items_count} / {p.total_qty}
                  </td>
                  {showCost && <td className="whitespace-nowrap px-4 py-3 text-right">{money(p.total_cost)}</td>}
                  <td className="px-4 py-3 text-slate-600">{p.created_by ?? '-'}</td>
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
