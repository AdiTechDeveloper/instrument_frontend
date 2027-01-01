import { useDeferredValue, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Repeat } from 'lucide-react'

import usePermission from '../hooks/usePermission'
import { useGetRepairsQuery } from '../../features/inventory/inventoryApi'
import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import { formatDate } from '../lib/download'
import { SaleForm } from './SaleCreatePage'
import SearchSelect from '../componenets/ui/SearchSelect'

const idList = (text) => (text ?? '').split(',').map(Number).filter(Boolean)

/**
 * New buyback, in 2 steps (kept in the URL: ?hospital=&items=1,2&step=form):
 * 1. Tick the old machine(s) the customer gives back: machines of open repair jobs that are still with us (server
 *    filter buyback=1), one hospital, from one or more jobs.
 * 2. The sale form for the new machine(s) (SaleForm in buyback mode), with where each old machine goes now.
 * The repair page links here with its hospital and machine(s) already ticked.
 * ?mode=direct: a direct exchange (no repair job): the sale form with the old machine(s) entered there. Without
 * repairs.update this is the only way.
 */
export default function BuybackNewPage() {
  const { can } = usePermission()
  const [params, setParams] = useSearchParams()
  const hospitalId = params.get('hospital') ?? ''
  const items = idList(params.get('items'))
  const step = params.get('step') === 'form' && items.length > 0 ? 'form' : 'pick'
  const fromRepairs = can('repairs.update')
  const direct = params.get('mode') === 'direct' || !fromRepairs
  const [search, setSearch] = useState('')
  const term = useDeferredValue(search.trim())

  const setUrl = (next) => setParams(Object.fromEntries(Object.entries({ hospital: hospitalId, items: items.join(','), ...next }).filter(([, v]) => v)), { replace: true })

  const { data: hospitals } = useGetHospitalOptionsQuery()
  // Step 1 lists the jobs by the search; step 2 needs every eligible machine of the hospital (no search)
  const { data, isLoading, isFetching, isError, refetch } = useGetRepairsQuery({
    buyback: 1,
    status: 'open',
    hospital_id: hospitalId || undefined,
    search: step === 'pick' ? term || undefined : undefined,
    per_page: 100,
  }, { skip: direct })
  const jobs = data?.data ?? []
  const machinesOf = (r) => (r.machines ?? []).filter((m) => m.can_buyback).map((m) => ({ ...m, repair_id: r.id, repair: r }))
  const all = jobs.flatMap(machinesOf)

  if (!can('prices.view')) {
    return (
      <div className="card p-6">
        <h1 className="page-title">New buyback</h1>
        <p className="mt-2 text-sm text-slate-600">A buyback makes a sale, so it needs the <span className="font-medium">See prices</span> access.</p>
        <Link to="/buybacks" className="mt-4 btn btn-secondary">Back to buybacks</Link>
      </div>
    )
  }

  if (direct) {
    return <SaleForm buyback={{ direct: true, backTo: fromRepairs ? '/buybacks/new' : '/buybacks' }} />
  }

  if (step === 'form') {
    if (isLoading) return <p className="text-slate-500">Loading...</p>
    const chosen = all.filter((m) => items.includes(m.item_id))
    if (isError || chosen.length !== items.length) {
      return (
        <div className="card p-6">
          <h1 className="page-title">New buyback</h1>
          <p className="mt-2 text-sm text-slate-600">
            {isError ? 'Could not load the repair jobs.' : 'A chosen machine cannot be bought back any more (its repair job changed). Choose again.'}
          </p>
          <button onClick={() => setUrl({ step: '' })} className="mt-4 btn btn-secondary">Choose the machines</button>
        </div>
      )
    }
    const first = chosen[0].repair
    return (
      <SaleForm
        key={items.join('-')}
        buyback={{
          hospital: first.hospital,
          doctorId: first.doctor?.id ?? null,
          machines: chosen.map(({ item_id, repair_id, serial_no, product, status }) => ({ item_id, repair_id, serial_no, product, status })),
          backTo: `/buybacks/new?hospital=${hospitalId}&items=${items.join(',')}`,
        }}
      />
    )
  }

  // Ticking a machine fixes the hospital: machines of other hospitals cannot be added to the same buyback
  const pickedHospital = items.length ? all.find((m) => items.includes(m.item_id))?.repair.hospital?.id ?? Number(hospitalId) : null
  const toggle = (m) => {
    const next = items.includes(m.item_id) ? items.filter((id) => id !== m.item_id) : [...items, m.item_id]
    setUrl({ items: next.join(','), hospital: next.length ? String(m.repair.hospital?.id ?? hospitalId) : hospitalId })
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">New buyback</h1>
          <p className="mt-1 text-sm text-slate-500">
            Tick the old machine(s) the customer gives back: one hospital, from one or more repair jobs. Next, choose the new
            machine(s). The old machines become ours; standby units out for them come back (also in the same trip).
          </p>
        </div>
        <Link to="/buybacks" className="btn btn-secondary">All buybacks</Link>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <span>
          <span className="font-medium">No repair job?</span> The customer gives the old machine straight for a new one (brought to the
          office, or collected with the delivery).
        </span>
        <Link to="/buybacks/new?mode=direct" className="btn btn-secondary btn-sm"><Repeat size={14} /> Direct exchange</Link>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <SearchSelect
            value={hospitalId}
            onChange={(e) => setUrl({ hospital: e.target.value, items: '' })}
            className="input w-auto max-w-xs"
            aria-label="Hospital"
          >
            <option value="">All hospitals</option>
            {(hospitals?.data ?? []).map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
          </SearchSelect>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            maxLength={100}
            placeholder="Hospital, serial or product"
            className="input max-w-xs"
            aria-label="Search repair jobs"
          />
        </div>

        <div className={`divide-y ${isFetching ? 'opacity-60' : ''}`}>
          {isLoading && <p className="px-4 py-8 text-center text-slate-500">Loading...</p>}
          {isError && (
            <div className="px-4 py-8 text-center">
              <p className="text-red-600">Could not load the repair jobs.</p>
              <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
            </div>
          )}
          {!isLoading && !isError && jobs.length === 0 && (
            <p className="px-4 py-8 text-center text-slate-500">
              {term || hospitalId ? 'No repair job matches.' : 'No open repair job has a customer machine with us right now.'}
            </p>
          )}
          {jobs.map((r) => {
            const machines = machinesOf(r)
            const otherHospital = pickedHospital && r.hospital?.id !== pickedHospital
            return (
              <div key={r.id} className={`px-4 py-3 ${otherHospital ? 'opacity-50' : ''}`}>
                <div>
                  <Link to={`/repairs/${r.id}`} className="link-action font-medium">Repair #{r.id}</Link>
                  <span className="ml-2 text-sm text-slate-500">{formatDate(r.start_date)}</span>
                  {r.standby_case && <span className="badge ml-2 bg-sky-50 text-sky-700">Standby case</span>}
                  <span className="ml-2 text-sm text-slate-700">{r.hospital?.name}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {machines.map((m) => (
                    <label
                      key={m.item_id}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${items.includes(m.item_id) ? 'border-brand-500 bg-brand-50' : 'border-slate-200'} ${otherHospital ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                      title={otherHospital ? 'Another hospital: one buyback is for one hospital' : m.status?.label}
                    >
                      <input type="checkbox" checked={items.includes(m.item_id)} disabled={Boolean(otherHospital)} onChange={() => toggle(m)} />
                      {m.product} <span className="font-mono">{m.serial_no}</span>
                    </label>
                  ))}
                  {machines.length === 0 && <span className="text-sm text-slate-500">Your access does not allow a buyback</span>}
                </div>
              </div>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t p-4">
          <span className="text-sm text-slate-600">{items.length} old machine{items.length === 1 ? '' : 's'} chosen</span>
          <button type="button" disabled={!items.length} onClick={() => setUrl({ step: 'form' })} className="btn btn-primary">
            <Repeat size={16} /> Continue: choose the new machine(s)
          </button>
        </div>
      </div>
    </div>
  )
}
