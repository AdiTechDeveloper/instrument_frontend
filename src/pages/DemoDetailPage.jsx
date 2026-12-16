import { useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import { Link, useParams } from 'react-router-dom'
import { BadgeIndianRupee, FileDown, FileText, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useCancelDemoMutation, useGetDemoQuery } from '../../features/demos/demosApi'
import MovementDispatches from '../componenets/dispatch/MovementDispatches'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import Modal from '../componenets/ui/Modal'
import { formatDate, formatDateTime, money, openFile } from '../lib/download'
import { CLOSE_REASON, DEMO_STATE, OUTCOME, accessoryCountText, daysLeftText } from '../lib/demos'

const REMINDER_LABEL = { demo_pre_end: 'Demo ending', demo_overdue: 'Demo overdue' }

function Info({ label, children }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-sm font-medium">{children ?? '-'}</div>
    </div>
  )
}

function CancelModal({ demo, onClose }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  useFocusFirstError(error)
  const [cancelDemo, { isLoading }] = useCancelDemoMutation()

  const submit = async (e) => {
    e.preventDefault()
    if (reason.trim().length < 5) return setError('Write at least 5 characters.')
    try {
      await cancelDemo({ id: demo.id, reason: reason.trim() }).unwrap()
      toast.success('Demo cancelled. Units are back in stock.')
      onClose()
    } catch (err) {
      setError(err?.data?.errors ? Object.values(err.data.errors)[0][0] : (err?.data?.message ?? 'Could not cancel.'))
    }
  }

  return (
    <Modal title="Cancel demo" onClose={onClose} locked={isLoading} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Only before the units leave the office. Units go back to stock, the proforma is cancelled and the reminders are removed.
        </p>
        <div>
          <label className="label mb-1.5 block">Reason</label>
          <textarea rows={3} maxLength={500} value={reason} onChange={(e) => (setReason(e.target.value), setError(''))} className={`input ${error ? 'input-error' : ''}`} />
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Keep demo</button>
          <button type="submit" disabled={isLoading} className="btn btn-danger">{isLoading ? 'Cancelling...' : 'Cancel demo'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function DemoDetailPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const showPrices = can('prices.view')
  const [cancelling, setCancelling] = useState(false)
  const { data, isLoading, isError, refetch } = useGetDemoQuery(id)
  const d = data?.data

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !d) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load this demo.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }

  const open = async (url, what) => {
    try {
      await openFile(url)
    } catch {
      toast.error(`Could not open the ${what}.`)
    }
  }
  const badge = DEMO_STATE[d.state]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/demos" className="text-sm text-slate-500 hover:underline">← Demos</Link>
          <h1 className="page-title flex flex-wrap items-center gap-3">
            Demo #{d.id}
            <span className={`badge ${badge.className}`}>{badge.label}{d.close_reason && d.state === 'closed' ? ` · ${CLOSE_REASON[d.close_reason] ?? d.close_reason}` : ''}</span>
            {d.days_left !== null && <span className="text-sm font-normal text-slate-500">{daysLeftText(d.days_left)}</span>}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {d.can.convert && (
            <Link to={`/demos/${d.id}/convert`} className="btn btn-primary"><BadgeIndianRupee size={16} /> Convert to sale</Link>
          )}
          {d.can.proforma && d.proforma && (
            <button onClick={() => open(`/invoices/${d.proforma.id}/pdf`, 'proforma')} className="btn btn-secondary"><FileDown size={16} /> Proforma</button>
          )}
          {d.status !== 'cancelled' && (can('invoices.view') || can('dispatches.view')) && (
            <button onClick={() => open(`/movements/${d.id}/challan`, 'delivery challan')} className="btn btn-secondary"><FileText size={16} /> Delivery challan</button>
          )}
          {d.can.cancel && (
            <button onClick={() => setCancelling(true)} className="btn btn-secondary text-red-600"><XCircle size={16} /> Cancel demo</button>
          )}
        </div>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-4">
        <Info label="Hospital">{d.hospital ? `${d.hospital.name}${d.hospital.city ? `, ${d.hospital.city}` : ''}` : '-'}</Info>
        <Info label="Doctor">{d.doctor?.name}</Info>
        <Info label="Period">{formatDate(d.start_date)} – {formatDate(d.end_date)} ({d.duration_days} days)</Info>
        <Info label={d.closed_on ? 'Closed on' : 'Units out'}>{d.closed_on ? formatDate(d.closed_on) : `${d.units_out} of ${d.units_count}`}</Info>
        <Info label="Proforma">
          {d.proforma ? `${d.proforma.number}${d.proforma.status === 'cancelled' ? ' (cancelled)' : ''}` : '-'}
          {showPrices && d.proforma?.total && <span className="ml-1 font-normal text-slate-500">{money(d.proforma.total)}</span>}
        </Info>
        <Info label="Reminders">
          {d.reminder_days_before ?? '-'} day(s) before end; {d.overdue_after_days ?? 1} day(s) after end, then every {d.overdue_repeat_days ?? '-'} day(s)
        </Info>
        <Info label="Created by">{d.created_by}</Info>
        {d.parent && (
          <Info label="Transferred from">
            <Link to={`/demos/${d.parent.id}`} className="link-action">#{d.parent.id} {d.parent.hospital}</Link>
          </Info>
        )}
        {d.transfers.length > 0 && (
          <Info label="Transferred to">
            {d.transfers.map((t) => <Link key={t.id} to={`/demos/${t.id}`} className="link-action mr-2">#{t.id} {t.hospital}</Link>)}
          </Info>
        )}
        {d.sales.length > 0 && (
          <Info label="Sold (converted)">
            {d.sales.map((s) => <Link key={s.id} to={`/sales/${s.id}`} className="link-action mr-2">{s.invoice ?? `Sale #${s.id}`}</Link>)}
          </Info>
        )}
        {d.notes && <div className="sm:col-span-4"><Info label="Notes"><span className="whitespace-pre-line font-normal">{d.notes}</span></Info></div>}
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
                <th className="px-5 py-2">On this demo</th>
                {showPrices && <th className="px-5 py-2 text-right">Proforma price</th>}
              </tr>
            </thead>
            <tbody>
              {d.items.map((i) => {
                const outcome = OUTCOME[i.outcome] ?? OUTCOME.out
                return (
                  <tr key={i.id} className="border-t">
                    <td className="px-5 py-3">
                      {i.unit ? <Link to={`/units/${i.unit.id}`} className="link-action font-mono">{i.unit.serial_no}</Link> : <span className="badge badge-gray">Accessory</span>}
                      {i.unit?.mfr_serial_no && <div className="text-xs text-slate-500">Mfr {i.unit.mfr_serial_no}</div>}
                    </td>
                    <td className="px-5 py-3">{i.product?.name}</td>
                    <td className="px-5 py-3">{i.unit ? <UnitStatusBadge status={i.unit.status} /> : <span className="text-xs text-slate-600">{accessoryCountText(i)}</span>}</td>
                    <td className="px-5 py-3">
                      <span className={`badge ${outcome.className}`}>{outcome.label}</span>
                      {i.returned_at && <span className="ml-2 text-xs text-slate-500">{formatDate(i.returned_at)}</span>}
                      {i.sale_id && <Link to={`/sales/${i.sale_id}`} className="link-action ml-2 text-xs">sale →</Link>}
                      {i.transfer_id && <Link to={`/demos/${i.transfer_id}`} className="link-action ml-2 text-xs">demo #{i.transfer_id} →</Link>}
                    </td>
                    {showPrices && <td className="whitespace-nowrap px-5 py-3 text-right">{i.is_accessory && !Number(i.unit_price) ? '-' : money(i.unit_price)}</td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {d.status === 'open' && (
          <p className="border-t px-5 py-3 text-xs text-slate-500">
            Units can come back one at a time: "Schedule pickup" lets you choose the units. If the customer sends or brings a unit to the office, use "Customer brought it back: scan" below.
            The demo closes when the last unit is back or sold.
          </p>
        )}
      </div>

      {d.reminders.length > 0 && (
        <div className="card">
          <h2 className="border-b px-5 py-3 font-semibold">Upcoming reminders</h2>
          <ul className="divide-y text-sm">
            {d.reminders.map((r, idx) => (
              <li key={idx} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2">
                <span>{REMINDER_LABEL[r.type] ?? r.type}</span>
                <span className="text-slate-600">
                  {formatDateTime(r.due_at)}{r.repeat_every_days ? `, then every ${r.repeat_every_days} day(s) until returned` : ''}
                </span>
              </li>
            ))}
          </ul>
          <p className="border-t px-5 py-2 text-xs text-slate-500">Sent to the hospital and our team. Sending starts with the WhatsApp module (M9).</p>
        </div>
      )}

      {d.status !== 'cancelled' && can('dispatches.view') && <MovementDispatches key={d.id} movementId={d.id} />}

      {cancelling && <CancelModal demo={d} onClose={() => setCancelling(false)} />}
    </div>
  )
}
