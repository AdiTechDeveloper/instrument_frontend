import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, Repeat, Send } from 'lucide-react'
import toast from 'react-hot-toast'

import {
  useCloseStandbyCaseMutation,
  useGetStandbyCaseQuery,
  useGiveStandbyUnitMutation,
  useReplaceStandbyUnitMutation,
} from '../../features/service/serviceApi'
import usePermission from '../hooks/usePermission'
import MovementDispatches from '../componenets/dispatch/MovementDispatches'
import InStockUnitPicker from '../componenets/inventory/InStockUnitPicker'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import WarrantyInfo from '../componenets/inventory/WarrantyInfo'
import Modal from '../componenets/ui/Modal'
import ReasonModal from '../componenets/ui/ReasonModal'
import { formatDate } from '../lib/download'

const today = () => new Date().toISOString().slice(0, 10)

// Standby unit dena (give) ya kharab unit badalna (replace: reason zaroori)
function UnitModal({ caseId, replace, onClose }) {
  const [unit, setUnit] = useState(null)
  const [expected, setExpected] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [give, giveState] = useGiveStandbyUnitMutation()
  const [swap, swapState] = useReplaceStandbyUnitMutation()
  const busy = giveState.isLoading || swapState.isLoading

  const submit = async (e) => {
    e.preventDefault()
    if (!unit) return setError('Choose a unit.')
    if (replace && reason.trim().length < 5) return setError('Write what went wrong (at least 5 characters).')
    try {
      const body = { id: caseId, unit_id: unit.id, expected_return_date: expected || null }
      await (replace ? swap({ ...body, reason: reason.trim() }) : give(body)).unwrap()
      toast.success(replace ? 'Replacement saved. Deliver it, and pick up the failed unit.' : 'Standby unit reserved. Now deliver it.')
      onClose()
    } catch (err) {
      setError(err?.data?.errors ? Object.values(err.data.errors)[0][0] : (err?.data?.message ?? 'Could not save.'))
    }
  }

  return (
    <Modal title={replace ? 'Replace failed standby unit' : 'Give standby unit'} onClose={onClose} locked={busy}>
      <form onSubmit={submit} className="space-y-4">
        {replace && (
          <div>
            <label className="label mb-1.5 block">What went wrong with the current standby unit?</label>
            <textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className="input" />
            <p className="mt-1 text-xs text-slate-500">When it is back at the office (scan / received), it goes to repair automatically.</p>
          </div>
        )}
        {unit ? (
          <div className="flex items-center justify-between rounded-lg border p-3 text-sm">
            <span><span className="font-mono font-medium">{unit.serial_no}</span> <span className="text-slate-600">{unit.product?.name}</span></span>
            <button type="button" onClick={() => setUnit(null)} className="btn btn-secondary btn-sm">Change</button>
          </div>
        ) : (
          <div className="-mx-5"><InStockUnitPicker onAdd={setUnit} addLabel="Choose" /></div>
        )}
        <div>
          <label className="label mb-1.5 block">Expected back (optional)</label>
          <input type="date" min={today()} value={expected} onChange={(e) => setExpected(e.target.value)} className="input max-w-xs" />
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={busy} className="btn btn-primary">{busy ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function StandbyDetailPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const [modal, setModal] = useState(null) // 'give' | 'replace' | 'close'
  const { data, isLoading, isError, refetch } = useGetStandbyCaseQuery(id)
  const [closeCase] = useCloseStandbyCaseMutation()
  const c = data?.data

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !c) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load this standby case.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }
  const a = c.customer_unit
  const openMoves = c.chain.filter((m) => m.status === 'open')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/standby" className="text-sm text-slate-500 hover:underline">← Standby cases</Link>
          <h1 className="page-title flex flex-wrap items-center gap-3">
            Standby case #{c.id}
            <span className={`badge ${c.status === 'open' ? 'badge-blue' : 'badge-gray'}`}>{c.status}</span>
          </h1>
          <p className="text-sm text-slate-600">{c.hospital?.name}{c.doctor ? ` · ${c.doctor.name}` : ''} · opened {formatDate(c.opened_at)}{c.closed_at ? ` · closed ${formatDate(c.closed_at)}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {c.can.give && <button onClick={() => setModal('give')} className="btn btn-primary"><Send size={16} /> Give standby unit</button>}
          {c.can.replace && <button onClick={() => setModal('replace')} className="btn btn-secondary"><Repeat size={16} /> Replace (unit failed)</button>}
          {c.status === 'open' && can('standby.update') && (
            <button onClick={() => setModal('close')} disabled={!c.can.close} title={c.close_blocker ?? ''} className="btn btn-secondary">
              <CheckCircle2 size={16} /> Close case
            </button>
          )}
        </div>
      </div>
      {c.status === 'open' && c.close_blocker && <p className="text-sm text-slate-500">To close: {c.close_blocker}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-2 p-5 text-sm">
          <h2 className="font-semibold">Customer machine (A)</h2>
          {a && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/units/${a.id}`} className="link-action font-mono">{a.serial_no}</Link>
                <UnitStatusBadge status={a.status} />
              </div>
              <div>{a.product}{a.model_number ? ` · ${a.model_number}` : ''}</div>
              <div className="text-slate-600">Mfr serial {a.mfr_serial_no ?? '-'} · {a.bought_from_us ? 'Bought from us' : 'Bought outside'}</div>
              <WarrantyInfo warranty={a.warranty} />
              <p className="text-xs text-slate-500">The warranty keeps running during standby (no pause).</p>
              {c.repair && <Link to={`/repairs/${c.repair.id}`} className="link-action">Repair #{c.repair.id} ({c.repair.status}) →</Link>}
            </>
          )}
        </div>
        <div className="card p-5 text-sm">
          <h2 className="mb-2 font-semibold">Standby chain</h2>
          {c.chain.length === 0 && <p className="text-slate-500">No standby unit given yet.</p>}
          <ol className="space-y-3">
            {c.chain.map((m, idx) => (
              <li key={m.id} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-500">{String.fromCharCode(66 + idx)}</span>
                  {m.unit && <Link to={`/units/${m.unit.id}`} className="link-action font-mono">{m.unit.serial_no}</Link>}
                  {m.unit && <UnitStatusBadge status={m.unit.status} />}
                  {m.failed && <span className="badge bg-red-50 text-red-700">Failed</span>}
                  {m.is_overdue && <span className="badge bg-red-50 text-red-700">Overdue</span>}
                  {m.id === c.active_movement_id && <span className="badge badge-green">Active</span>}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {formatDate(m.start_date)}{m.expected_return_date ? ` · expected back ${formatDate(m.expected_return_date)}` : ''}
                  {m.closed_on ? ` · back ${formatDate(m.closed_on)}` : ''}
                  {m.failure_note ? ` · ${m.failure_note}` : ''}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {c.notes && <div className="card p-5 text-sm"><h2 className="mb-1 font-semibold">Notes</h2><p className="whitespace-pre-line">{c.notes}</p></div>}

      {can('dispatches.view') && openMoves.map((m) => (
        <div key={m.id}>
          <h3 className="mb-2 text-sm font-medium text-slate-600">Standby unit {m.unit?.serial_no}{m.failed ? ' (failed: pick it up)' : ''}</h3>
          <MovementDispatches movementId={m.id} />
        </div>
      ))}

      {(modal === 'give' || modal === 'replace') && <UnitModal caseId={c.id} replace={modal === 'replace'} onClose={() => setModal(null)} />}
      {modal === 'close' && (
        <ReasonModal
          title="Close standby case"
          intro="Machine A is back with the customer and no standby unit is out."
          label="Closing note"
          minLength={0}
          confirmText="Close case"
          onSubmit={async (notes) => {
            await closeCase({ id: c.id, notes: notes || null }).unwrap()
            toast.success('Standby case closed.')
          }}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}
