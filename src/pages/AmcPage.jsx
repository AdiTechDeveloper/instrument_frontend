import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertTriangle, CalendarCheck, CalendarDays, RefreshCw, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import {
  useDeleteAmcVisitMutation,
  useGetAmcQuery,
  useGetAmcsQuery,
  useRecordAmcVisitMutation,
  useUpdateAmcScheduleMutation,
} from '../../features/sales/amcApi'
import RenewWarrantyModal from '../componenets/sales/RenewWarrantyModal'
import VisitDatesInput from '../componenets/sales/VisitDatesInput'
import { spreadVisitDates, visitDatesError } from '../lib/sales'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import Modal from '../componenets/ui/Modal'
import Pagination from '../componenets/ui/Pagination'
import StateTabs from '../componenets/ui/StateTabs'
import { formatDate, formatDateTime } from '../lib/download'
import { CHROME, SERIES } from '../lib/charts'

const TABS = [
  { key: 'active', label: 'Running' },
  { key: 'renewal_due', label: 'Renewal due' },
  { key: 'visits_overdue', label: 'Visit overdue' },
  { key: 'visits_left', label: 'Visits left' },
  { key: 'upcoming', label: 'Starts later' },
  { key: 'expired', label: 'Expired' },
  { key: '', label: 'All' },
]

const AMC_STATE = {
  active: { label: 'AMC running', className: 'badge-green' },
  upcoming: { label: 'AMC starts later', className: 'badge-blue' },
  expired: { label: 'AMC expired', className: 'badge-gray' },
  none: { label: 'No AMC', className: 'badge-gray' },
}

const today = () => new Date().toISOString().slice(0, 10)

/** One dot per visit: filled = done, empty = left. Text alongside (colour alone says nothing). */
function VisitDots({ done, total }) {
  if (!total) return <span className="text-sm text-slate-400">No visits in this AMC</span>
  return (
    <div>
      <div className="flex flex-wrap gap-1" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={i < done ? { background: SERIES[0] } : { background: CHROME.surface, boxShadow: `inset 0 0 0 1.5px ${CHROME.axis}` }}
          />
        ))}
      </div>
      <div className="mt-1 text-xs text-slate-600">
        {done} of {total} done · <span className="font-medium text-slate-900">{total - done} left</span>
      </div>
    </div>
  )
}

function Tile({ label, value, sub, warn = false }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 flex items-center gap-2 text-2xl font-semibold text-slate-900">
        {warn && value > 0 && <AlertTriangle size={18} className="text-red-600" aria-hidden="true" />}
        {value ?? '-'}
      </div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  )
}

export default function AmcPage() {
  const [params, setParams] = useSearchParams()
  const state = params.get('state') ?? 'active'
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState(null)
  const [renewing, setRenewing] = useState(null)
  const debounced = useDebounce(search, 400)

  const { data, isLoading, isFetching, isError, refetch } = useGetAmcsQuery({
    page, per_page: 15, state: state || undefined, search: debounced || undefined,
  })
  const rows = data?.data ?? []
  const sum = data?.summary

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Warranty &amp; AMC</h1>
          <p className="text-sm text-slate-500">
            AMC service visits (done and left), the visit plan, and renewing a warranty or AMC that is ending.
          </p>
        </div>
      </div>

      {sum && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <Tile label="AMCs running" value={sum.contracts.active} sub={`${sum.contracts.upcoming} start later`} />
          <Tile label="Renewal due" value={sum.renewal_due} sub="warranty or AMC ends in 90 days (or just ended)" warn />
          <Tile label="Visits done" value={sum.visits.done} sub={`of ${sum.visits.planned} planned`} />
          <Tile label="Visits left" value={sum.visits.left} sub="in running / upcoming AMCs" />
          <Tile label="Visits overdue" value={sum.visits.overdue} sub="due date passed, not recorded" warn />
          <Tile label="AMCs ending" value={sum.contracts.ending_90_days} sub={`next 90 days · ${sum.contracts.expired} expired`} />
        </div>
      )}

      <StateTabs tabs={TABS} value={state} onChange={(k) => (setParams(k === 'active' ? {} : { state: k }), setPage(1))} />

      <div className="card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <input value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} maxLength={100} placeholder="Serial, product or hospital" className="input max-w-xs" />
        </div>
        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="px-4 py-3">Machine</th>
                <th className="px-4 py-3">Hospital</th>
                <th className="px-4 py-3">Warranty / AMC</th>
                <th className="px-4 py-3">Service visits</th>
                <th className="px-4 py-3">Next visit due</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>}
              {isError && (
                <tr><td colSpan={6} className="px-4 py-8 text-center"><p className="text-red-600">Could not load AMCs.</p><button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button></td></tr>
              )}
              {!isLoading && !isError && rows.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">{state === 'renewal_due' ? 'Nothing to renew in the next 90 days.' : 'No AMCs here.'}</td></tr>
              )}
              {rows.map((a) => {
                const badge = AMC_STATE[a.state]
                return (
                  <tr key={a.id} className="border-t align-top">
                    <td className="px-4 py-3">
                      {a.unit ? <Link to={`/units/${a.unit.id}`} className="link-action font-mono">{a.unit.serial_no}</Link> : '-'}
                      <div className="text-xs text-slate-500">{a.unit?.product?.name}</div>
                    </td>
                    <td className="px-4 py-3">
                      {a.hospital?.name ?? '-'}
                      {a.hospital?.city && <div className="text-xs text-slate-500">{a.hospital.city}</div>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="text-xs text-slate-500">
                        {a.warranty_end ? (
                          <>
                            Warranty till {formatDate(a.warranty_end)}
                            {!a.under_warranty && <span className="ml-1 text-red-600">(ended)</span>}
                          </>
                        ) : 'No warranty'}
                      </div>
                      {a.amc_end && <div>{formatDate(a.amc_start)} – {formatDate(a.amc_end)}</div>}
                      <div className="mt-1"><span className={`badge ${badge.className}`}>{badge.label}</span></div>
                    </td>
                    <td className="px-4 py-3">
                      {a.state === 'none' ? <span className="text-sm text-slate-400">-</span> : <VisitDots done={a.visits_done} total={a.visits_total} />}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {a.next_visit_due ? formatDate(a.next_visit_due) : <span className="text-slate-400">-</span>}
                      {a.visits_overdue > 0 && (
                        <div className="mt-1">
                          <span className="badge bg-red-50 text-red-700"><AlertTriangle size={12} aria-hidden="true" /> {a.visits_overdue} overdue</span>
                        </div>
                      )}
                      {a.last_visit_date && <div className="mt-1 text-xs text-slate-500">Last visit {formatDate(a.last_visit_date)}</div>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {a.state !== 'none' && <button onClick={() => setOpenId(a.id)} className="btn btn-secondary btn-sm">Visits</button>}
                        {a.can_renew && (
                          <button onClick={() => setRenewing(a)} className="btn btn-secondary btn-sm"><RefreshCw size={13} /> Renew</button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <Pagination meta={data?.meta} onPageChange={setPage} />
      </div>

      {openId && <AmcVisitsModal id={openId} onClose={() => setOpenId(null)} onRenew={(a) => (setOpenId(null), setRenewing(a))} />}
      {renewing && (
        <RenewWarrantyModal
          w={renewing}
          title={`Renew · ${renewing.unit?.serial_no ?? ''}${renewing.hospital ? ` · ${renewing.hospital.name}` : ''}`}
          onClose={() => setRenewing(null)}
        />
      )}
    </div>
  )
}

/** One AMC: visit plan (the office can change it), visits done, record a new visit, renewals (sales.update). */
function AmcVisitsModal({ id, onClose, onRenew }) {
  const { can } = usePermission()
  const { data, isLoading } = useGetAmcQuery(id)
  const [record, recordState] = useRecordAmcVisitMutation()
  const [remove, removeState] = useDeleteAmcVisitMutation()
  const [visitDate, setVisitDate] = useState(today())
  const [doneBy, setDoneBy] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(null)
  const [plan, setPlan] = useState(null) // null = closed; array = dates being edited
  const [planError, setPlanError] = useState('')
  const [saveSchedule, scheduleState] = useUpdateAmcScheduleMutation()
  const a = data?.data
  const canPlan = can('sales.update') && a && a.visits_total > 0 && a.amc_end >= today()

  const savePlan = async () => {
    const msg = visitDatesError(plan, a.amc_start, a.amc_end)
    if (msg) return setPlanError(msg)
    try {
      await saveSchedule({ id, visit_dates: plan }).unwrap()
      toast.success('Visit dates saved. Reminders follow the new dates.')
      setPlan(null)
      setPlanError('')
    } catch (err) {
      setPlanError(err?.data?.errors ? Object.values(err.data.errors)[0][0] : 'Could not save the dates.')
    }
  }
  const canRecord = can('sales.update') && a && a.visits_left > 0 && a.state !== 'upcoming'

  const submit = async (ev) => {
    ev.preventDefault()
    setError('')
    if (!visitDate) return setError('Choose the visit date.')
    try {
      await record({ id, visit_date: visitDate, done_by: doneBy.trim() || undefined, notes: notes.trim() || undefined }).unwrap()
      toast.success('AMC visit recorded.')
      setDoneBy('')
      setNotes('')
    } catch (err) {
      setError(err?.data?.errors ? Object.values(err.data.errors)[0][0] : (err?.data?.message ?? 'Could not save.'))
    }
  }

  const confirmDelete = async () => {
    try {
      await remove(deleting.id).unwrap()
      toast.success('Visit removed.')
    } catch {
      toast.error('Could not remove the visit.')
    }
    setDeleting(null)
  }

  return (
    <Modal title={a ? `AMC · ${a.unit?.serial_no ?? ''}` : 'AMC'} onClose={onClose} locked={recordState.isLoading || scheduleState.isLoading}>
      {isLoading || !a ? (
        <p className="text-sm text-slate-500">Loading...</p>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div><span className="text-slate-500">Machine:</span> {a.unit?.product?.name}</div>
            <div><span className="text-slate-500">Hospital:</span> {a.hospital?.name ?? '-'}</div>
            <div><span className="text-slate-500">Warranty:</span> {a.warranty_end ? `${formatDate(a.warranty_start)} – ${formatDate(a.warranty_end)}` : 'No warranty'}</div>
            <div><span className="text-slate-500">AMC:</span> {formatDate(a.amc_start)} – {formatDate(a.amc_end)}</div>
          </div>
          {a.can_renew && (
            <button type="button" onClick={() => onRenew(a)} className="btn btn-secondary btn-sm"><RefreshCw size={13} /> Renew warranty / AMC</button>
          )}

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Visit plan {a.visit_dates_typed && <span className="font-normal text-slate-500">(dates set by the office)</span>}</h3>
              {canPlan && !plan && (
                <button type="button" onClick={() => (setPlan(a.visit_schedule), setPlanError(''))} className="btn btn-secondary btn-sm">
                  <CalendarDays size={13} /> Change visit dates
                </button>
              )}
            </div>
            <VisitDots done={a.visits_done} total={a.visits_total} />
            {plan ? (
              <div className="mt-3 space-y-2">
                <VisitDatesInput from={a.amc_start} to={a.amc_end} count={a.visits_total} value={plan} doneCount={a.visits_done}
                  onChange={(d) => (setPlan(d ?? spreadVisitDates(a.amc_start, a.amc_end, a.visits_total)), setPlanError(''))} error={planError} />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => (setPlan(null), setPlanError(''))} disabled={scheduleState.isLoading} className="btn btn-secondary btn-sm">Cancel</button>
                  <button type="button" onClick={savePlan} disabled={scheduleState.isLoading || !plan} className="btn btn-primary btn-sm">
                    {scheduleState.isLoading ? 'Saving...' : 'Save dates'}
                  </button>
                </div>
              </div>
            ) : a.visit_schedule.length > 0 && (
              <ol className="mt-2 grid gap-1 text-xs text-slate-600 sm:grid-cols-2">
                {a.visit_schedule.map((d, i) => (
                  <li key={`${d}-${i}`}>
                    Visit {i + 1}: {formatDate(d)} {i < a.visits_done ? '· done' : ''}
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">Visits done ({a.visits?.length ?? 0})</h3>
            {(a.visits ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">No visit recorded yet.</p>
            ) : (
              <ul className="divide-y rounded-lg border text-sm">
                {a.visits.map((v) => (
                  <li key={v.id} className="flex items-start justify-between gap-3 px-3 py-2">
                    <div>
                      <div className="font-medium">{formatDate(v.visit_date)}{v.done_by ? ` · ${v.done_by}` : ''}</div>
                      {v.notes && <div className="text-slate-600">{v.notes}</div>}
                      <div className="text-xs text-slate-500">Recorded by {v.recorded_by ?? '-'} on {formatDateTime(v.recorded_at)}</div>
                    </div>
                    {v.earlier_period && <span className="badge badge-gray shrink-0">Earlier AMC</span>}
                    {can('sales.update') && !v.earlier_period && (
                      <button onClick={() => setDeleting(v)} className="btn btn-secondary btn-sm text-red-600" aria-label="Remove visit">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {canRecord && (
            <form onSubmit={submit} className="space-y-3 rounded-lg bg-slate-50 p-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold"><CalendarCheck size={16} /> Record a service visit</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label mb-1.5 block">Visit date</label>
                  <input type="date" min={a.amc_start} max={a.amc_end < today() ? a.amc_end : today()} value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="input" />
                </div>
                <div>
                  <label className="label mb-1.5 block">Done by (optional)</label>
                  <input value={doneBy} maxLength={120} onChange={(e) => setDoneBy(e.target.value)} placeholder="Engineer name" className="input" />
                </div>
              </div>
              <div>
                <label className="label mb-1.5 block">Work done (optional)</label>
                <textarea rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder="Cleaning, calibration, parts checked..." />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button type="submit" disabled={recordState.isLoading} className="btn btn-primary">
                {recordState.isLoading ? 'Saving...' : 'Save visit'}
              </button>
            </form>
          )}
          {a.visits_total > 0 && a.visits_left === 0 && <p className="text-sm text-slate-600">All visits of this AMC are done.</p>}
          {a.state === 'upcoming' && <p className="text-sm text-slate-600">The AMC starts on {formatDate(a.amc_start)}; visits can be recorded from then.</p>}

          {(a.renewals ?? []).length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">Renewals ({a.renewals.length})</h3>
              <ul className="divide-y rounded-lg border text-sm">
                {a.renewals.map((r) => (
                  <li key={r.id} className="space-y-0.5 px-3 py-2">
                    {r.new_warranty_end && <div>Warranty: {formatDate(r.old_warranty_end)} → <b>{formatDate(r.new_warranty_end)}</b></div>}
                    {r.new_amc_end && (
                      <div>
                        AMC: {r.old_amc_end ? formatDate(r.old_amc_end) : 'none'} → <b>{formatDate(r.new_amc_start)} – {formatDate(r.new_amc_end)}</b>
                        {r.amc_services_added > 0 && `, +${r.amc_services_added} visit(s)`}
                      </div>
                    )}
                    {r.note && <div className="text-slate-600">{r.note}</div>}
                    <div className="text-xs text-slate-500">By {r.renewed_by ?? '-'} on {formatDateTime(r.renewed_at)}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {deleting && (
        <ConfirmDialog
          title="Remove this visit?"
          message={`The visit of ${formatDate(deleting.visit_date)} is removed and counted as left again.`}
          confirmLabel="Remove"
          loadingLabel="Removing..."
          loading={removeState.isLoading}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </Modal>
  )
}
