import { useState } from 'react'

import useDebounce from '../hooks/useDebounce'
import { useGetMessageLogsQuery } from '../../features/messages/messagesApi'
import Pagination from '../componenets/ui/Pagination'
import { formatDateTime } from '../lib/download'
import SearchSelect from '../componenets/ui/SearchSelect'

const STATUS = { sent: 'badge-green', failed: 'bg-red-50 text-red-700', queued: 'bg-amber-50 text-amber-700' }

// Every message sent (OTP masked). Also the reason for failed WhatsApp messages.
export default function MessageLogPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [key, setKey] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebounce(search, 400)
  const { data, isLoading, isFetching, isError, refetch } = useGetMessageLogsQuery({
    page, per_page: 25, search: debounced || undefined, status: status || undefined, template_key: key || undefined, from: from || undefined, to: to || undefined,
  })
  const rows = data?.data ?? []
  const set = (fn) => (e) => (fn(e.target.value), setPage(1))

  return (
    <div>
      <h1 className="page-title mb-4">Message log</h1>
      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <input value={search} onChange={set(setSearch)} maxLength={100} placeholder="Phone or text" className="input max-w-xs" />
          <SearchSelect value={status} onChange={set(setStatus)} className="input w-auto">
            <option value="">All statuses</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
            <option value="queued">Queued</option>
          </SearchSelect>
          <SearchSelect value={key} onChange={set(setKey)} className="input w-auto">
            <option value="">All types</option>
            {['otp', 'delivery_ack', 'pickup_ack', 'staff_assignment', 'warranty_expiry', 'amc_service_due', 'amc_expiry', 'demo_pre_end', 'demo_overdue', 'standby_overdue', 'emergency_overdue', 'vendor_overdue'].map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </SearchSelect>
          <label className="flex items-center gap-2 text-sm text-slate-600">From <input type="date" value={from} onChange={set(setFrom)} className="input w-auto" /></label>
          <label className="flex items-center gap-2 text-sm text-slate-600">To <input type="date" value={to} onChange={set(setTo)} className="input w-auto" /></label>
        </div>
        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">To</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Text</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>}
              {isError && <tr><td colSpan={5} className="px-4 py-8 text-center"><p className="text-red-600">Could not load the log.</p><button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button></td></tr>}
              {!isLoading && !isError && rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">No messages.</td></tr>}
              {rows.map((m) => (
                <tr key={m.id} className="border-t align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-xs">{formatDateTime(m.created_at)}<div className="text-slate-500">{m.channel}{m.user ? ` · ${m.user}` : ''}</div></td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{m.to_phone}</td>
                  <td className="px-4 py-3 text-xs">{m.template_key ?? '-'}{m.related && <div className="text-slate-500">{m.related}</div>}</td>
                  <td className="max-w-md px-4 py-3 text-xs text-slate-700">{m.body}</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${STATUS[m.status] ?? 'badge-gray'}`}>{m.status}</span>
                    {m.error && <div className="mt-1 max-w-xs text-xs text-red-600">{m.error}</div>}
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
