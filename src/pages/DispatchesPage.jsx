import { useState } from 'react'
import { Link } from 'react-router-dom'

import useDebounce from '../hooks/useDebounce'
import { useGetActiveUserOptionsQuery, useGetDispatchesQuery } from '../../features/dispatch/dispatchApi'
import { useGetDeliveryChannelsQuery } from '../../features/settings/settingsApi'
import Pagination from '../componenets/ui/Pagination'
import { DISPATCH_STATUS_CLASS, dispatchStatusLabel } from '../lib/dispatch'
import { formatDateTime } from '../lib/download'
import SearchSelect from '../componenets/ui/SearchSelect'

const EMPTY = { search: '', status: 'pending,in_transit', direction: '', channel: '', assigned_user_id: '' }

// The office dispatch board: all deliveries and pickups, open ones first.
export default function DispatchesPage() {
  const [filters, setFilters] = useState(EMPTY)
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(filters.search, 400)
  const { data: channels } = useGetDeliveryChannelsQuery()
  const { data: users } = useGetActiveUserOptionsQuery()

  const { data, isLoading, isFetching, isError, refetch } = useGetDispatchesQuery({
    page,
    per_page: 20,
    search: debouncedSearch || undefined,
    status: filters.status || undefined,
    direction: filters.direction || undefined,
    channel: filters.channel || undefined,
    assigned_user_id: filters.assigned_user_id || undefined,
  })

  const setFilter = (k, v) => {
    setFilters((f) => ({ ...f, [k]: v }))
    setPage(1)
  }

  const rows = data?.data ?? []

  return (
    <div>
      <h1 className="page-title mb-4">Dispatches</h1>

      <div className="card">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <input
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            maxLength={100}
            placeholder="Search hospital, product, serial or tracking ref"
            className="input max-w-xs"
          />
          <SearchSelect value={filters.status} onChange={(e) => setFilter('status', e.target.value)} className="input w-auto">
            <option value="pending,in_transit">Open</option>
            <option value="delivered">Done</option>
            <option value="cancelled">Cancelled</option>
            <option value="">All</option>
          </SearchSelect>
          <SearchSelect value={filters.direction} onChange={(e) => setFilter('direction', e.target.value)} className="input w-auto">
            <option value="">Deliveries and pickups</option>
            <option value="deliver">Deliveries</option>
            <option value="pickup">Pickups</option>
          </SearchSelect>
          <SearchSelect value={filters.channel} onChange={(e) => setFilter('channel', e.target.value)} className="input w-auto">
            <option value="">All channels</option>
            {(channels?.data ?? []).map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </SearchSelect>
          <SearchSelect value={filters.assigned_user_id} onChange={(e) => setFilter('assigned_user_id', e.target.value)} className="input w-auto">
            <option value="">Any staff</option>
            {(users?.data ?? []).map((u) => (
              <option key={u.value} value={u.value}>{u.label}</option>
            ))}
          </SearchSelect>
        </div>

        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="px-4 py-3">Dispatch</th>
                <th className="px-4 py-3">For</th>
                <th className="px-4 py-3">Hospital / vendor</th>
                <th className="px-4 py-3">Units</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>}
              {isError && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center">
                    <p className="text-red-600">Could not load dispatches.</p>
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
                  </td>
                </tr>
              )}
              {!isLoading && !isError && rows.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No dispatches here.</td></tr>
              )}
              {rows.map((d) => (
                <tr key={d.id} className="border-t">
                  <td className="px-4 py-3">
                    <Link to={`/movements/${d.movement.id}`} className="link-action">
                      {d.direction === 'deliver' ? 'Delivery' : 'Pickup'} #{d.id}
                    </Link>
                    <div className="text-xs text-slate-500">{formatDateTime(d.created_at)}</div>
                  </td>
                  <td className="px-4 py-3">{d.movement.type.label} #{d.movement.id}</td>
                  <td className="px-4 py-3">{d.movement.hospital?.name ?? d.movement.vendor ?? '-'}</td>
                  <td className="px-4 py-3">
                    {d.movement.units.map((u) => (
                      <div key={u.id} className="font-mono text-xs">{u.serial_no}</div>
                    ))}
                  </td>
                  <td className="px-4 py-3">
                    {d.channel.label}
                    <div className="text-xs text-slate-500">{d.assigned_user?.name ?? d.tracking_ref ?? ''}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${DISPATCH_STATUS_CLASS[d.status]}`}>{dispatchStatusLabel(d)}</span>
                    {d.otp?.active && <div className="mt-1 text-xs text-slate-500">OTP sent</div>}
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
