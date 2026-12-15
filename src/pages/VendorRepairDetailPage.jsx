import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PackageCheck, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { accessoryText } from '../lib/accessories'

import {
  useCancelVendorRepairMutation,
  useGetVendorRepairQuery,
  useReceiveFromVendorMutation,
} from '../../features/service/serviceApi'
import usePermission from '../hooks/usePermission'
import MovementDispatches from '../componenets/dispatch/MovementDispatches'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import Modal from '../componenets/ui/Modal'
import ReasonModal from '../componenets/ui/ReasonModal'
import { formatDate } from '../lib/download'
import { daysLeftText } from '../lib/demos'
import { VENDOR_OUTCOME, VENDOR_REPAIR_STATE } from '../lib/service'

function Info({ label, children }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-sm font-medium">{children ?? '-'}</div>
    </div>
  )
}

function ReceiveModal({ repair, item, onClose }) {
  const [outcome, setOutcome] = useState('repaired')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [receive, { isLoading }] = useReceiveFromVendorMutation()
  const own = item.unit.ownership === 'own'

  const submit = async (e) => {
    e.preventDefault()
    try {
      await receive({ id: repair.id, unit_id: item.unit.id, outcome, notes: notes.trim() || null }).unwrap()
      toast.success('Received from vendor.')
      onClose()
    } catch (err) {
      setError(err?.data?.errors ? Object.values(err.data.errors)[0][0] : (err?.data?.message ?? 'Could not save.'))
    }
  }

  return (
    <Modal title={`Back from vendor: ${item.unit.serial_no}`} onClose={onClose} locked={isLoading} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2 text-sm">
          {['repaired', 'not_repaired'].map((o) => (
            <label key={o} className="flex items-center gap-2">
              <input type="radio" checked={outcome === o} onChange={() => setOutcome(o)} /> {VENDOR_OUTCOME[o].label}
            </label>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {own
            ? outcome === 'repaired' ? 'Our unit goes back to stock.' : 'Our unit stays under repair.'
            : 'Customer machine: it stays on its repair job, ready to be sent back to the customer from the repair page.'}
        </p>
        <div>
          <label className="label mb-1.5 block">Vendor notes (optional)</label>
          <textarea rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder="What the vendor did / said" />
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function VendorRepairDetailPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const [receiving, setReceiving] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const { data, isLoading, isError, refetch } = useGetVendorRepairQuery(id)
  const [cancelRepair] = useCancelVendorRepairMutation()
  const r = data?.data

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !r) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load this vendor repair.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }
  const badge = VENDOR_REPAIR_STATE[r.state]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/vendor-repairs" className="text-sm text-slate-500 hover:underline">← Vendor repairs</Link>
          <h1 className="page-title flex flex-wrap items-center gap-3">
            Vendor repair #{r.id}
            <span className={`badge ${badge.className}`}>{badge.label}</span>
            {r.days_left !== null && r.state !== 'to_send' && <span className="text-sm font-normal text-slate-500">{daysLeftText(r.days_left)}</span>}
          </h1>
        </div>
        {r.can.cancel && <button onClick={() => setCancelling(true)} className="btn btn-secondary text-red-600"><XCircle size={16} /> Cancel</button>}
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-4">
        <Info label="Vendor">
          {r.vendor?.alias_name}
          {r.vendor?.name && <div className="font-normal text-slate-600">{r.vendor.name}{r.vendor.phone ? ` · ${r.vendor.phone}` : ''}</div>}
        </Info>
        <Info label="Sent / expected back">{formatDate(r.start_date)} – {formatDate(r.expected_return_date)}</Info>
        <Info label={r.closed_on ? 'Closed on' : 'Units at vendor side'}>{r.closed_on ? formatDate(r.closed_on) : `${r.units_out} of ${r.units_count}`}</Info>
        <Info label="Created by">{r.created_by}</Info>
        {r.notes && <div className="sm:col-span-4"><Info label="Notes"><span className="whitespace-pre-line font-normal">{r.notes}</span></Info></div>}
      </div>

      <div className="card">
        <h2 className="border-b px-5 py-3 font-semibold">Units</h2>
        <div className="divide-y">
          {r.items.map((i) => (
            <div key={i.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 text-sm">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {i.unit && <Link to={`/units/${i.unit.id}`} className="link-action font-mono">{i.unit.serial_no}</Link>}
                  <span className="text-slate-600">{i.product?.name}</span>
                  {i.unit && <UnitStatusBadge status={i.unit.status} />}
                  {i.unit?.ownership === 'customer' && <span className="badge badge-purple">Customer{i.unit.owner ? `: ${i.unit.owner}` : ''}</span>}
                </div>
                <div className="text-slate-600">Problem: {i.problem}</div>
                {i.accessories?.length > 0 && <div className="text-slate-600">With: {accessoryText(i.accessories)}</div>}
                {i.outcome && (
                  <div>
                    <span className={`badge ${VENDOR_OUTCOME[i.outcome]?.className ?? 'badge-gray'}`}>{VENDOR_OUTCOME[i.outcome]?.label ?? i.outcome}</span>
                    {i.returned_at && <span className="ml-2 text-xs text-slate-500">{formatDate(i.returned_at)}</span>}
                    {i.return_notes && <span className="ml-2 text-slate-600">{i.return_notes}</span>}
                  </div>
                )}
              </div>
              {r.can.receive && i.can_receive && (
                <button onClick={() => setReceiving(i)} className="btn btn-primary btn-sm"><PackageCheck size={14} /> Received from vendor</button>
              )}
            </div>
          ))}
        </div>
        {r.status === 'open' && (
          <p className="border-t px-5 py-3 text-xs text-slate-500">
            First "Send to vendor" below (delivery). When the vendor returns a unit, use "Received from vendor" (or pick up + scan).
          </p>
        )}
      </div>

      {r.status !== 'cancelled' && can('dispatches.view') && <MovementDispatches key={r.id} movementId={r.id} />}

      {receiving && <ReceiveModal repair={r} item={receiving} onClose={() => setReceiving(null)} />}
      {cancelling && (
        <ReasonModal
          title="Cancel vendor repair"
          intro="Only before it is sent. The units stay under repair at the office."
          confirmText="Cancel"
          cancelText="Keep"
          danger
          onSubmit={async (reason) => {
            await cancelRepair({ id: r.id, reason }).unwrap()
            toast.success('Cancelled.')
          }}
          onClose={() => setCancelling(false)}
        />
      )}
    </div>
  )
}
