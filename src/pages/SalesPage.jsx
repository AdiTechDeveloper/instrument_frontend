import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FileDown } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import { useGetSalesQuery } from '../../features/sales/salesApi'
import Pagination from '../componenets/ui/Pagination'
import { formatDate, money, openFile } from '../lib/download'
import { DELIVERY_BADGE } from '../lib/sales'

export default function SalesPage() {
  const { can } = usePermission()
  const showPrices = can('prices.view')

  const [search, setSearch] = useState('')
  const [params] = useSearchParams()
  const [status, setStatus] = useState(() => params.get('status') ?? '')
  const [hospitalId, setHospitalId] = useState(() => params.get('hospital_id') ?? '')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(search, 400)

  const { data: hospitals } = useGetHospitalOptionsQuery()
  const { data, isLoading, isFetching, isError, refetch } = useGetSalesQuery({
    page,
    per_page: 15,
    search: debouncedSearch || undefined,
    status: status || undefined,
    hospital_id: hospitalId || undefined,
    from: from || undefined,
    to: to || undefined,
  })

  const rows = data?.data ?? []
  const colSpan = showPrices ? 7 : 6
  const hasFilters = Boolean(search || status || hospitalId || from || to)
  const filter = (setter) => (e) => {
    setter(e.target.value)
    setPage(1)
  }

  const download = async (sale) => {
    try {
      await openFile(`/invoices/${sale.invoice.id}/pdf`)
    } catch {
      toast.error('Could not open the invoice.')
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Sales</h1>
        {can('sales.create') && showPrices && (
          <Link to="/sales/new" className="btn btn-primary">New sale</Link>
        )}
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <input value={search} onChange={filter(setSearch)} maxLength={100} placeholder="Hospital, invoice no, product or serial" className="input max-w-xs" />
          <select value={status} onChange={filter(setStatus)} className="input w-auto">
            <option value="">All</option>
            <option value="open">Not delivered</option>
            <option value="closed">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select value={hospitalId} onChange={filter(setHospitalId)} className="input w-auto max-w-xs">
            <option value="">All hospitals</option>
            {(hospitals?.data ?? []).map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            From <input type="date" value={from} onChange={filter(setFrom)} className="input w-auto" />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            To <input type="date" value={to} onChange={filter(setTo)} className="input w-auto" />
          </label>
          {hasFilters && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSearch('')
                setStatus('')
                setHospitalId('')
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
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Delivery</th>
                {showPrices && <th className="px-4 py-3 text-right">Total</th>}
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
              )}
              {isError && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center">
                    <p className="text-red-600">Could not load sales.</p>
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
                  </td>
                </tr>
              )}
              {!isLoading && !isError && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">
                    {hasFilters ? 'No sales match your filters.' : 'No sales yet.'}
                  </td>
                </tr>
              )}
              {rows.map((s) => {
                const badge = DELIVERY_BADGE[s.delivery]
                const accessories = s.items.filter((i) => !i.unit).length
                return (
                  <tr key={s.id} className="border-t">
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(s.date)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Link to={`/sales/${s.id}`} className="link-action font-mono">{s.invoice?.number ?? `#${s.id}`}</Link>
                    </td>
                    <td className="px-4 py-3">
                      {s.hospital?.name}
                      {s.doctor && <div className="text-xs text-slate-500">{s.doctor.name}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {s.units_count} unit{s.units_count === 1 ? '' : 's'}
                      {accessories > 0 && `, ${accessories} accessor${accessories === 1 ? 'y' : 'ies'}`}
                    </td>
                    <td className="px-4 py-3"><span className={`badge ${badge.className}`}>{badge.label}</span></td>
                    {showPrices && <td className="whitespace-nowrap px-4 py-3 text-right">{money(s.invoice?.total)}</td>}
                    <td className="px-4 py-3 text-right">
                      {s.can.invoice && s.invoice && (
                        <button onClick={() => download(s)} className="btn btn-secondary btn-sm" title="Open invoice PDF">
                          <FileDown size={14} />
                        </button>
                      )}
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
