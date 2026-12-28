import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BadgeIndianRupee, CalendarClock, FileText, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useCancelEmergencyMutation, useGetEmergencyQuery } from '../../features/service/serviceApi'
import MovementDispatches from '../componenets/dispatch/MovementDispatches'
import ExtendEndDateModal from '../componenets/dispatch/ExtendEndDateModal'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import ReasonModal from '../componenets/ui/ReasonModal'
import { formatDate, openFile } from '../lib/download'
import { CLOSE_REASON, OUTCOME, accessoryCountText, daysLeftText } from '../lib/demos'
import { EMERGENCY_STATE } from '../lib/service'

function Info({ label, children }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-sm font-medium">{children ?? '-'}</div>
    </div>
  )
}

export default function EmergencyDetailPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const [cancelling, setCancelling] = useState(false)
  const [extending, setExtending] = useState(false)
  const { data, isLoading, isError, refetch } = useGetEmergencyQuery(id)
  const [cancelEmergency] = useCancelEmergencyMutation()
  const e = data?.data

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !e) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load this emergency.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }
  const badge = EMERGENCY_STATE[e.state]
  const challan = async () => {
    try {
      await openFile(`/movements/${e.id}/challan`)
    } catch {
      toast.error('Could not open the delivery challan.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/emergencies" className="text-sm text-slate-500 hover:underline">← Emergencies</Link>
          <h1 className="page-title flex flex-wrap items-center gap-3">
            Emergency #{e.id}
            <span className={`badge ${badge.className}`}>{badge.label}{e.close_reason && e.state === 'closed' ? ` · ${CLOSE_REASON[e.close_reason] ?? e.close_reason}` : ''}</span>
            {e.is_urgent && e.status === 'open' && <span className="badge bg-red-50 text-red-700">Urgent</span>}
            {e.days_left !== null && <span className="text-sm font-normal text-slate-500">{daysLeftText(e.days_left)}</span>}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {e.can.convert && <Link to={`/emergencies/${e.id}/convert`} className="btn btn-primary"><BadgeIndianRupee size={16} /> Convert to sale</Link>}
          {e.status !== 'cancelled' && (can('invoices.view') || can('dispatches.view')) && (
            <button onClick={challan} className="btn btn-secondary"><FileText size={16} /> Delivery challan</button>
          )}
          {e.can.extend && <button onClick={() => setExtending(true)} className="btn btn-secondary"><CalendarClock size={16} /> Change end date</button>}
          {e.can.cancel && <button onClick={() => setCancelling(true)} className="btn btn-secondary text-red-600"><XCircle size={16} /> Cancel</button>}
        </div>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-4">
        <Info label="Hospital">{e.hospital ? `${e.hospital.name}${e.hospital.city ? `, ${e.hospital.city}` : ''}` : '-'}</Info>
        <Info label="Doctor">{e.doctor?.name}</Info>
        <Info label="Given / expected back">{formatDate(e.start_date)} – {formatDate(e.end_date)}</Info>
        <Info label={e.closed_on ? 'Closed on' : 'Units out'}>{e.closed_on ? formatDate(e.closed_on) : `${e.units_out} of ${e.units_count}`}</Info>
        <div className="sm:col-span-2"><Info label="Reason"><span className="font-normal">{e.reason}</span></Info></div>
        <Info label="Charge">Free (challan only)</Info>
        <Info label="Created by">{e.created_by}</Info>
        {e.parent && <Info label="Transferred from"><Link to={`/emergencies/${e.parent.id}`} className="link-action">#{e.parent.id} {e.parent.hospital}</Link></Info>}
        {e.transfers.length > 0 && (
          <Info label="Transferred to">{e.transfers.map((t) => <Link key={t.id} to={`/emergencies/${t.id}`} className="link-action mr-2">#{t.id} {t.hospital}</Link>)}</Info>
        )}
        {e.sales.length > 0 && (
          <Info label="Sold (converted)">{e.sales.map((s) => <Link key={s.id} to={`/sales/${s.id}`} className="link-action mr-2">{s.invoice ?? `Sale #${s.id}`}</Link>)}</Info>
        )}
        {e.notes && <div className="sm:col-span-4"><Info label="Notes"><span className="whitespace-pre-line font-normal">{e.notes}</span></Info></div>}
      </div>

      <div className="card">
        <h2 className="border-b px-5 py-3 font-semibold">Units</h2>
        <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th className="px-5 py-2">Unit</th>
              <th className="px-5 py-2">Product</th>
              <th className="px-5 py-2">Status now</th>
              <th className="px-5 py-2">On this emergency</th>
            </tr>
          </thead>
          <tbody>
            {e.items.map((i) => {
              const o = OUTCOME[i.outcome] ?? OUTCOME.out
              return (
                <tr key={i.id} className="border-t">
                  <td className="px-5 py-3">{i.unit ? <Link to={`/units/${i.unit.id}`} className="link-action font-mono">{i.unit.serial_no}</Link> : <span className="badge badge-gray">Accessory</span>}</td>
                  <td className="px-5 py-3">{i.product?.name}</td>
                  <td className="px-5 py-3">{i.unit ? <UnitStatusBadge status={i.unit.status} /> : <span className="text-xs text-slate-600">{accessoryCountText(i)}</span>}</td>
                  <td className="px-5 py-3">
                    <span className={`badge ${o.className}`}>{o.label}</span>
                    {i.returned_at && <span className="ml-2 text-xs text-slate-500">{formatDate(i.returned_at)}</span>}
                    {i.transfer_id && <Link to={`/emergencies/${i.transfer_id}`} className="link-action ml-2 text-xs">#{i.transfer_id} →</Link>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
      </div>

      {e.status !== 'cancelled' && can('dispatches.view') && <MovementDispatches key={e.id} movementId={e.id} />}

      {extending && <ExtendEndDateModal kind="emergency" id={e.id} currentEnd={e.end_date} onClose={() => setExtending(false)} />}
      {cancelling && (
        <ReasonModal
          title="Cancel emergency"
          intro="Only before the units leave the office. Units go back to stock."
          confirmText="Cancel emergency"
          cancelText="Keep it"
          danger
          onSubmit={async (reason) => {
            await cancelEmergency({ id: e.id, reason }).unwrap()
            toast.success('Emergency cancelled.')
          }}
          onClose={() => setCancelling(false)}
        />
      )}
    </div>
  )
}
