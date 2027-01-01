import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FileDown, Receipt } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import { useGetSalesQuery } from '../../features/sales/salesApi'
import Pagination from '../componenets/ui/Pagination'
import { formatDate, money, openFile } from '../lib/download'
import { DELIVERY_BADGE } from '../lib/sales'
import SearchSelect from '../componenets/ui/SearchSelect'

// One list, three menu entries: all sales, challans waiting for their bill, buyback sales
const KINDS = {
  sales: { title: 'Sales', empty: 'No sales yet.' },
  challans: {
    title: 'Challans (bill pending)',
    hint: 'Sales saved with their delivery challan and no tax invoice yet. Make the bill when the customer needs it; a cash sale can stay here.',
    fixed: { bill: 'pending' },
    empty: 'Every sale has its bill.',
  },
  buybacks: {
    title: 'Buybacks',
    hint: 'A machine came for repair and the customer took a new one: the old machine became ours.',
    fixed: { buyback: 1 },
    empty: 'No buyback yet.',
  },
}

export default function SalesPage({ kind = 'sales' }) {
  const k = KINDS[kind]
  const { can } = usePermission()
  const showPrices = can('prices.view')

  const [search, setSearch] = useState('')
  const [params] = useSearchParams()
  const [status, setStatus] = useState(() => params.get('status') ?? '')
  const [hospitalId, setHospitalId] = useState(() => params.get('hospital_id') ?? '')
  const [bill, setBill] = useState(() => params.get('bill') ?? '')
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
    bill: bill || undefined,
    ...k.fixed,
    from: from || undefined,
    to: to || undefined,
  })

  const rows = data?.data ?? []
  const colSpan = (showPrices ? 7 : 6) + (kind === 'buybacks' ? 1 : 0)
  const hasFilters = Boolean(search || status || hospitalId || bill || from || to)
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
        <div>
          <h1 className="page-title">{k.title}</h1>
          {k.hint && <p className="mt-1 text-sm text-slate-500">{k.hint}</p>}
        </div>
        {kind === 'sales' && can('sales.create') && showPrices && (
          <Link to="/sales/new" className="btn btn-primary">New sale</Link>
        )}
        {kind === 'buybacks' && can('sales.create') && can('repairs.update') && showPrices && (
          <Link to="/buybacks/new" className="btn btn-primary">New buyback</Link>
        )}
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <input value={search} onChange={filter(setSearch)} maxLength={100} placeholder="Hospital, invoice no, product or serial" className="input max-w-xs" />
          <SearchSelect value={status} onChange={filter(setStatus)} className="input w-auto">
            <option value="">All</option>
            <option value="open">Not delivered</option>
            <option value="closed">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </SearchSelect>
          {!k.fixed?.bill && (
            <SearchSelect value={bill} onChange={filter(setBill)} className="input w-auto">
              <option value="">Billed or not</option>
              <option value="pending">Bill pending</option>
            </SearchSelect>
          )}
          <SearchSelect value={hospitalId} onChange={filter(setHospitalId)} className="input w-auto max-w-xs">
            <option value="">All hospitals</option>
            {(hospitals?.data ?? []).map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
          </SearchSelect>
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
                setBill('')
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
                {kind === 'buybacks' && <th className="px-4 py-3">Old machines (now ours)</th>}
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
                    {hasFilters ? 'No sales match your filters.' : k.empty}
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
                      {!s.invoice && s.challan && <div className="text-xs text-slate-500">{s.challan.number}</div>}
                    </td>
                    <td className="px-4 py-3">
                      {s.hospital?.name}
                      {s.doctor && <div className="text-xs text-slate-500">{s.doctor.name}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {s.units_count} unit{s.units_count === 1 ? '' : 's'}
                      {accessories > 0 && `, ${accessories} accessor${accessories === 1 ? 'y' : 'ies'}`}
                    </td>
                    {kind === 'buybacks' && (
                      <td className="px-4 py-3">
                        {(s.buyback ?? []).map((m) => (
                          <div key={m.unit_id} className="mb-1 last:mb-0">
                            <Link to={`/units/${m.unit_id}`} className="link-action font-mono">{m.serial_no}</Link>
                            <div className="text-xs text-slate-500">
                              {m.product} · <Link to={`/repairs/${m.repair_id}`} className="link-action">repair #{m.repair_id}</Link>
                            </div>
                          </div>
                        ))}
                      </td>
                    )}
                    <td className="px-4 py-3"><span className={`badge ${badge.className}`}>{badge.label}</span></td>
                    {showPrices && (
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {s.invoice && s.invoice.status !== 'cancelled' ? money(s.invoice.total) : s.bill_pending ? <span className="badge bg-amber-50 text-amber-700">Bill pending</span> : '-'}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {s.can.make_bill && kind !== 'sales' && (
                        <Link to={`/sales/${s.id}?bill=1`} className="btn btn-primary btn-sm mr-1"><Receipt size={14} /> Make bill</Link>
                      )}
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
