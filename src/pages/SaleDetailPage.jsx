import { useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { FileDown, FileText, Receipt, Repeat, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useCancelSaleMutation, useGetSaleQuery, useMakeSaleBillMutation } from '../../features/sales/salesApi'
import MovementDispatches from '../componenets/dispatch/MovementDispatches'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import WarrantyInfo from '../componenets/inventory/WarrantyInfo'
import Modal from '../componenets/ui/Modal'
import PhonePicker from '../componenets/ui/PhonePicker'
import LinePricesModal from '../componenets/sales/LinePricesModal'
import BuybackSource from '../componenets/sales/BuybackSource'
import usePhonePicker, { customerContacts } from '../hooks/usePhonePicker'
import { toastWhatsApp } from '../lib/whatsapp'
import { formatDate, money, openFile } from '../lib/download'
import { numberRange } from '../lib/inputFilters'
import { isOptionalMoney, OPTIONAL_PRICE_ERROR, priceOrNull } from '../lib/price'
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
          Units go back to stock, accessories are added back, the challan (and the tax invoice, if made) is marked cancelled and its warranty and reminders are removed.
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

const todayIso = () => new Date().toISOString().slice(0, 10)
const LESS_FILTER = numberRange({ max: 99999999.99, decimals: 2 })
// Errors this modal shows under its own fields (the line errors are shown by LinePricesModal)
const OWN_FIELDS = ['invoice_date', 'less_amount']

/**
 * "Make sale bill": the tax invoice of the sale, when it is needed (a cash sale can stay with its challan only).
 * Prices not known yet can stay empty: they are saved and no bill is made. Buyback sale: the value of the old machine
 * is taken off under the total.
 */
function SaleBillModal({ sale, onClose }) {
  const [makeBill, { isLoading }] = useMakeSaleBillMutation()
  const [invoiceDate, setInvoiceDate] = useState(todayIso())
  const [less, setLess] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const picker = usePhonePicker(() => customerContacts(sale.hospital, sale.doctor))

  const lines = sale.items.map((i) => ({
    id: i.id,
    title: `${i.product?.name ?? 'Item'}${i.product?.model_number ? ` (${i.product.model_number})` : ''}`,
    sub: i.unit ? `S/N ${i.unit.serial_no}` : `Accessory · qty ${i.qty}`,
    qty: i.unit ? 1 : i.qty,
    value: i.unit_price,
  }))

  const submit = async (items, allPriced) => {
    const errs = {}
    if (!invoiceDate || invoiceDate > todayIso()) errs.invoice_date = 'The invoice date cannot be in the future.'
    else if (sale.date && invoiceDate < sale.date) errs.invoice_date = 'The invoice date cannot be before the sale date.'
    if (sale.buyback && !isOptionalMoney(less)) errs.less_amount = OPTIONAL_PRICE_ERROR
    setFieldErrors(errs)
    const pending = allPriced ? picker.check() : null
    if (pending) picker.setError(pending)
    if (Object.keys(errs).length || pending) throw { handled: true }
    try {
      const res = await makeBill({
        id: sale.id, invoice_date: invoiceDate, items,
        ...(sale.buyback ? { less_amount: priceOrNull(less) } : {}),
        phones: allPriced ? picker.chosen : [],
      }).unwrap()
      if (res.data.invoice) toastWhatsApp(`Tax invoice ${res.data.invoice.number} created.`, 'Bill', res.whatsapp?.sent, res.whatsapp?.failed)
      else toast.success('Prices saved. The sale bill is made when every line has a price.')
    } catch (err) {
      const list = err?.data?.errors ?? {}
      const own = Object.fromEntries(OWN_FIELDS.filter((k) => list[k]).map((k) => [k, list[k][0]]))
      setFieldErrors(own)
      // Only errors of this modal's own fields: shown under them, nothing more to show.
      if (Object.keys(own).length && Object.keys(list).every((k) => OWN_FIELDS.includes(k))) throw { handled: true }
      throw err
    }
  }

  return (
    <LinePricesModal
      title="Make sale bill"
      intro="The tax invoice of this sale, sent to the customer on WhatsApp. Check the selling price of each line (before GST). A box can stay empty if the price is still not known: the others are saved and no bill is made yet."
      lines={lines}
      onSubmit={submit}
      saving={isLoading}
      onClose={onClose}
      submitLabel={(all) => (all ? 'Make sale bill' : 'Save prices')}
      note={(all) => (all ? 'The tax invoice gets the next bill number now and is sent to the ticked numbers.' : 'Some prices are still empty: no bill yet.')}
    >
      <div>
        <label htmlFor="sale-bill-date" className="label mb-1.5 block">Invoice date</label>
        <input
          id="sale-bill-date"
          type="date"
          min={sale.date ?? undefined}
          max={todayIso()}
          value={invoiceDate}
          onChange={(e) => (setInvoiceDate(e.target.value), setFieldErrors((f) => ({ ...f, invoice_date: undefined })))}
          className={`input max-w-xs ${fieldErrors.invoice_date ? 'input-error' : ''}`}
        />
        {fieldErrors.invoice_date ? (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.invoice_date}</p>
        ) : (
          <p className="mt-1 text-xs text-slate-500">Not before the last tax invoice, so the bill numbers stay in date order.</p>
        )}
      </div>
      {sale.buyback && (
        <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3">
          <label htmlFor="sale-bill-less" className="label mb-1.5 block">Buyback value of the old machine{sale.buyback.length > 1 ? 's' : ''} (₹, taken off the total)</label>
          <input
            id="sale-bill-less"
            inputMode="decimal"
            placeholder="0"
            value={less}
            onChange={(e) => (setLess(LESS_FILTER.fn(e.target.value)), setFieldErrors((f) => ({ ...f, less_amount: undefined })))}
            className={`input max-w-xs ${fieldErrors.less_amount ? 'input-error' : ''}`}
          />
          {fieldErrors.less_amount ? (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.less_amount}</p>
          ) : (
            <p className="mt-1 text-xs text-slate-600">
              {sale.buyback.map((m) => `${m.product ?? 'Machine'} S/N ${m.serial_no}`).join(', ')}. One amount for all of them, shown under
              the bill total as &ldquo;Less: buyback&rdquo;; empty = no deduction.
            </p>
          )}
        </div>
      )}
      <div className="rounded-lg border p-3">
        <PhonePicker
          picker={picker}
          id={`sale-bill-${sale.id}`}
          legend="Send the bill on WhatsApp to"
          emptyText="No mobile number saved for this hospital or doctor. Add one below, or leave it empty to send nothing."
        />
        <p className="mt-2 text-xs text-slate-500">With no number ticked the bill is made but not sent (for example a cash sale that needs a printed bill).</p>
      </div>
    </LinePricesModal>
  )
}

export default function SaleDetailPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const showPrices = can('prices.view')
  const [cancelling, setCancelling] = useState(false)
  // ?bill=1 (from the Challans list): open "Make sale bill" straight away
  const [params, setParams] = useSearchParams()
  const [billing, setBilling] = useState(() => params.get('bill') === '1')
  const closeBill = () => {
    setBilling(false)
    if (params.has('bill')) setParams({}, { replace: true })
  }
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
  const billed = inv && inv.status !== 'cancelled'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/sales" className="text-sm text-slate-500 hover:underline">← Sales</Link>
          <h1 className="page-title flex flex-wrap items-center gap-3">
            Sale {billed ? inv.number : `#${s.id}`}
            <span className={`badge ${badge.className}`}>{badge.label}</span>
            {s.bill_pending && <span className="badge bg-amber-50 text-amber-800">Bill pending</span>}
            {s.buyback && <span className="badge bg-sky-50 text-sky-700">Buyback</span>}
            {inv?.status === 'cancelled' && <span className="badge bg-red-50 text-red-700">Invoice cancelled</span>}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {s.can.invoice && inv && (
            <button onClick={() => open(`/invoices/${inv.id}/pdf`, 'invoice')} className="btn btn-primary">
              <FileDown size={16} /> Tax invoice
            </button>
          )}
          {s.can.challan && (can('invoices.view') || can('dispatches.view')) && (
            <button onClick={() => open(`/movements/${s.id}/challan`, 'delivery challan')} className="btn btn-secondary">
              <FileText size={16} /> Delivery challan{s.challan ? ` ${s.challan.number}` : ''}
            </button>
          )}
          {s.can.make_bill && (
            <button onClick={() => setBilling(true)} className="btn btn-primary">
              <Receipt size={16} /> Make sale bill
            </button>
          )}
          {s.can.cancel && (
            <button onClick={() => setCancelling(true)} className="btn btn-secondary text-red-600">
              <XCircle size={16} /> Cancel sale
            </button>
          )}
        </div>
      </div>

      {s.bill_pending && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          <span className="font-medium">No sale bill yet.</span> This sale has its delivery challan{s.challan ? ` (${s.challan.number})` : ''}.
          {s.prices_pending ? ' Some prices are not known yet.' : ''}
          {s.can.make_bill
            ? ' Press "Make sale bill" when the customer needs the tax invoice (before or after the delivery). A cash sale can stay without one.'
            : ' Someone with "See prices" access makes the bill.'}
        </div>
      )}

      {s.buyback && (
        <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          <Repeat size={16} className="mt-0.5 shrink-0" />
          <span>
            <span className="font-medium">Buyback.</span> The customer gave back their{' '}
            {s.buyback.map((m, i) => (
              <span key={m.unit_id}>
                {i > 0 && ', '}
                <Link to={`/units/${m.unit_id}`} className="link-action">{m.product ?? 'machine'} {m.serial_no}</Link>
                {' '}(<BuybackSource machine={m} />)
              </span>
            ))}
            {s.buyback.some((m) => m.to_collect)
              ? '. A machine "to collect" is still at the hospital: pick it up (also in the same trip as the delivery); it becomes ours when it reaches the office. '
              : `; ${s.buyback.length > 1 ? 'they are' : 'it is'} ours now. `}
            Their value can be taken off when the sale bill is made.
          </span>
        </div>
      )}

      <div className="card grid gap-4 p-5 sm:grid-cols-4">
        <Info label="Hospital">{s.hospital ? `${s.hospital.name}${s.hospital.city ? `, ${s.hospital.city}` : ''}` : '-'}</Info>
        <Info label="Doctor">{s.doctor?.name}</Info>
        <Info label="Sale date">{formatDate(s.date)}</Info>
        {billed && <Info label="Invoice date">{formatDate(inv.date)}</Info>}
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
          {inv.less_amount != null && (
            <Info label="Less buyback / payable">- {money(inv.less_amount)} = <span className="text-base">{money(inv.payable)}</span></Info>
          )}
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
                      {i.unit_price == null ? <span className="text-amber-700">Not set</span> : money(i.unit_price)}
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
      {billing && s.can.make_bill && <SaleBillModal sale={s} onClose={closeBill} />}
    </div>
  )
}
