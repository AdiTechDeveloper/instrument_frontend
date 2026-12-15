import { useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import { Link, useParams } from 'react-router-dom'
import { FileDown, FileText, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useCancelSaleMutation, useGetSaleQuery } from '../../features/sales/salesApi'
import MovementDispatches from '../componenets/dispatch/MovementDispatches'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import WarrantyInfo from '../componenets/inventory/WarrantyInfo'
import Modal from '../componenets/ui/Modal'
import { formatDate, money, openFile } from '../lib/download'
import { DELIVERY_BADGE } from '../lib/sales'

function Info({ label, children }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-sm font-medium">{children ?? '-'}</div>
    </div>
  )
}

function CancelModal({ sale, onClose }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  useFocusFirstError(error)
  const [cancelSale, { isLoading }] = useCancelSaleMutation()

  const submit = async (e) => {
    e.preventDefault()
    if (reason.trim().length < 5) return setError('Write at least 5 characters.')
    try {
      await cancelSale({ id: sale.id, reason: reason.trim() }).unwrap()
      toast.success('Sale cancelled. Units are back in stock.')
      onClose()
    } catch (err) {
      setError(err?.data?.errors ? Object.values(err.data.errors)[0][0] : (err?.data?.message ?? 'Could not cancel.'))
    }
  }

  return (
    <Modal title="Cancel sale" onClose={onClose} locked={isLoading} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Units go back to stock, accessories are added back, the invoice is marked cancelled and its warranty and reminders are removed.
          A sale already out for delivery must have its dispatch cancelled first.
        </p>
        <div>
          <label className="label mb-1.5 block">Reason</label>
          <textarea rows={3} maxLength={500} value={reason} onChange={(e) => (setReason(e.target.value), setError(''))} className={`input ${error ? 'input-error' : ''}`} />
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Keep sale</button>
          <button type="submit" disabled={isLoading} className="btn btn-danger">{isLoading ? 'Cancelling...' : 'Cancel sale'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function SaleDetailPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const showPrices = can('prices.view')
  const [cancelling, setCancelling] = useState(false)
  const { data, isLoading, isError, refetch } = useGetSaleQuery(id)
  const s = data?.data

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !s) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load this sale.</p>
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
  const badge = DELIVERY_BADGE[s.delivery]
  const inv = s.invoice
  const intraState = inv && Number(inv.igst) === 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/sales" className="text-sm text-slate-500 hover:underline">← Sales</Link>
          <h1 className="page-title flex flex-wrap items-center gap-3">
            Sale {inv?.number ?? `#${s.id}`}
            <span className={`badge ${badge.className}`}>{badge.label}</span>
            {inv?.status === 'cancelled' && <span className="badge bg-red-50 text-red-700">Invoice cancelled</span>}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {s.can.invoice && inv && (
            <button onClick={() => open(`/invoices/${inv.id}/pdf`, 'invoice')} className="btn btn-primary">
              <FileDown size={16} /> Tax invoice
            </button>
          )}
          {s.status !== 'cancelled' && (can('invoices.view') || can('dispatches.view')) && (
            <button onClick={() => open(`/movements/${s.id}/challan`, 'delivery challan')} className="btn btn-secondary">
              <FileText size={16} /> Delivery challan
            </button>
          )}
          {s.can.cancel && (
            <button onClick={() => setCancelling(true)} className="btn btn-secondary text-red-600">
              <XCircle size={16} /> Cancel sale
            </button>
          )}
        </div>
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-4">
        <Info label="Hospital">{s.hospital ? `${s.hospital.name}${s.hospital.city ? `, ${s.hospital.city}` : ''}` : '-'}</Info>
        <Info label="Doctor">{s.doctor?.name}</Info>
        <Info label="Invoice date">{formatDate(inv?.date ?? s.date)}</Info>
        <Info label="Delivered on">{formatDate(s.delivered_on)}</Info>
        <Info label="Created by">{s.created_by}</Info>
        {s.notes && <div className="sm:col-span-3"><Info label="Notes"><span className="whitespace-pre-line font-normal">{s.notes}</span></Info></div>}
      </div>

      {showPrices && inv && (
        <div className="card grid gap-4 p-5 sm:grid-cols-4">
          <Info label="Taxable">{money(inv.taxable)}</Info>
          {intraState ? (
            <Info label="CGST + SGST">{money(inv.cgst)} + {money(inv.sgst)}</Info>
          ) : (
            <Info label="IGST">{money(inv.igst)}</Info>
          )}
          <Info label="Invoice total"><span className="text-base">{money(inv.total)}</span></Info>
        </div>
      )}

      <div className="card">
        <h2 className="border-b px-5 py-3 font-semibold">Items</h2>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th className="px-5 py-2">Item</th>
                <th className="px-5 py-2">Product</th>
                <th className="px-5 py-2">Status</th>
                <th className="px-5 py-2">Warranty / AMC</th>
                {showPrices && <th className="px-5 py-2 text-right">Price</th>}
              </tr>
            </thead>
            <tbody>
              {s.items.map((i) => (
                <tr key={i.id} className="border-t align-top">
                  <td className="px-5 py-3">
                    {i.unit ? (
                      <Link to={`/units/${i.unit.id}`} className="link-action font-mono">{i.unit.serial_no}</Link>
                    ) : (
                      `Qty ${i.qty}`
                    )}
                    {i.unit?.mfr_serial_no && <div className="text-xs text-slate-500">Mfr {i.unit.mfr_serial_no}</div>}
                  </td>
                  <td className="px-5 py-3">{i.product?.name}{i.product?.model_number ? ` (${i.product.model_number})` : ''}</td>
                  <td className="px-5 py-3">{i.unit && <UnitStatusBadge status={i.unit.status} />}</td>
                  <td className="px-5 py-3">{i.unit ? <WarrantyInfo warranty={i.unit.warranty} /> : <span className="text-sm text-slate-400">-</span>}</td>
                  {showPrices && (
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {money(i.unit_price)}
                      {!i.unit && i.qty > 1 && <div className="text-xs text-slate-500">× {i.qty} = {money(Number(i.unit_price) * i.qty)}</div>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {s.status !== 'cancelled' && can('dispatches.view') && <MovementDispatches key={s.id} movementId={s.id} />}

      {cancelling && <CancelModal sale={s} onClose={() => setCancelling(false)} />}
    </div>
  )
}
