import { useState } from 'react'
import { Link } from 'react-router-dom'
import { History, MapPin, ScanLine, Search } from 'lucide-react'

import { useLazyLookupUnitQuery } from '../../../features/inventory/inventoryApi'
import usePermission from '../../hooks/usePermission'
import { formatDate } from '../../lib/download'
import UnitStatusBadge from '../inventory/UnitStatusBadge'

// Dashboard part 2: type our serial or the manufacturer's serial and see where the machine is now.
export default function TrackMachine() {
  const { can } = usePermission()
  const [q, setQ] = useState('')
  const [searched, setSearched] = useState('')
  const [lookup, { data, isFetching, isError }] = useLazyLookupUnitQuery()
  const units = searched ? data?.data ?? [] : []

  const submit = (e) => {
    e.preventDefault()
    const term = q.trim()
    if (!term) return
    setSearched(term)
    lookup(term)
  }

  return (
    <div className="card p-4">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="track-serial" className="sr-only">Serial number</label>
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            id="track-serial"
            value={q}
            maxLength={100}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Our serial (e.g. OCUL-2612-00001) or the manufacturer's serial"
            className="input pl-9"
            autoComplete="off"
          />
        </div>
        <button type="submit" disabled={isFetching || !q.trim()} className="btn btn-primary">{isFetching ? 'Searching...' : 'Track'}</button>
        {can('units.scan') && (
          <Link to="/scan" className="btn btn-secondary inline-flex items-center justify-center gap-1.5">
            <ScanLine size={16} aria-hidden /> Scan label
          </Link>
        )}
      </form>

      {searched && !isFetching && (
        <div className="mt-3">
          {isError && <p className="text-sm text-red-600">Could not search. Try again.</p>}
          {!isError && units.length === 0 && (
            <p className="text-sm text-slate-600">No machine with the serial <span className="font-medium">{searched}</span>. Check the number (it must match fully).</p>
          )}
          <div className="space-y-2">
            {units.map((u) => (
              <div key={u.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{u.serial_no}</span>
                    <UnitStatusBadge status={u.status} />
                    {u.ownership === 'customer' && <span className="text-xs text-slate-500">Customer machine</span>}
                  </div>
                  <div className="text-sm text-slate-600">
                    {u.product?.name}{u.product?.model_number ? ` (${u.product.model_number})` : ''}
                    {u.mfr_serial_no && <span className="text-slate-400"> · Mfr S/N {u.mfr_serial_no}</span>}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                    {(u.holder?.name || u.owner_hospital?.name) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} aria-hidden /> {u.holder?.name ?? u.owner_hospital?.name}
                      </span>
                    )}
                    {u.warranty?.warranty_end && <span>Warranty till {formatDate(u.warranty.warranty_end)}</span>}
                    {u.warranty?.amc_end && <span>AMC till {formatDate(u.warranty.amc_end)}</span>}
                  </div>
                </div>
                <Link to={`/units/${u.id}`} className="btn btn-secondary btn-sm inline-flex shrink-0 items-center gap-1.5">
                  <History size={14} aria-hidden /> Full history
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
