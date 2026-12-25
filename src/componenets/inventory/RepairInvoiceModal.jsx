import { useState } from 'react'
import useFocusFirstError from '../../hooks/useFocusFirstError'
import { Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import usePhonePicker, { customerContacts } from '../../hooks/usePhonePicker'
import PhonePicker from '../ui/PhonePicker'
import { useCreateRepairInvoiceMutation } from '../../../features/service/serviceApi'
import { money } from '../../lib/download'
import { numberRange } from '../../lib/inputFilters'

const PRICE = numberRange({ max: 99999999.99, decimals: 2 })
const GST = numberRange({ max: 100, decimals: 2 })
const today = () => new Date().toISOString().slice(0, 10)
const EMPTY = { description: '', hsn_code: '998719', qty: '1', rate: '', gst_rate: '18' }

/**
 * Repair invoice (REP series) for an out-of-warranty customer repair: service / parts lines.
 * GST split (CGST+SGST or IGST) the server works out from the hospital's state.
 */
export default function RepairInvoiceModal({ repair, onClose }) {
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState([{ ...EMPTY, description: 'Repair service charges' }])
  const [errors, setErrors] = useState({})
  useFocusFirstError(errors)
  const [create, { isLoading }] = useCreateRepairInvoiceMutation()
  const picker = usePhonePicker(() => customerContacts(repair.hospital, repair.doctor))
  const { chosen } = picker
  const underWarranty = repair.warranty?.under_warranty || repair.warranty?.under_amc

  const patch = (i, p) => setLines((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const total = lines.reduce((s, l) => {
    const t = (Number(l.qty) || 0) * (Number(l.rate) || 0)
    return s + t + Math.round(t * (Number(l.gst_rate) || 0)) / 100
  }, 0)

  const submit = async (ev) => {
    ev.preventDefault()
    const e = {}
    lines.forEach((l, i) => {
      if (!l.description.trim()) e[`lines.${i}.description`] = 'Required'
      if (!(Number(l.qty) >= 1)) e[`lines.${i}.qty`] = 'Min 1'
      if (!/^\d+(\.\d{1,2})?$/.test(l.rate)) e[`lines.${i}.rate`] = 'Enter the rate'
      if (l.hsn_code && !/^\d{4,8}$/.test(l.hsn_code)) e[`lines.${i}.hsn_code`] = '4-8 digits'
    })
    // A typed number not added yet: the message shows under the number box and goes once it is added
    const pending = picker.check()
    if (pending) picker.setError(pending)
    else if (chosen.length > 5) e.phones = 'At most 5 numbers.'
    setErrors(e)
    if (Object.keys(e).length || pending) return
    try {
      const res = await create({
        id: repair.id,
        invoice_date: date,
        notes: notes.trim() || null,
        lines: lines.map((l) => ({ description: l.description.trim(), hsn_code: l.hsn_code || null, qty: Number(l.qty), rate: l.rate, gst_rate: l.gst_rate || '0' })),
        // Who gets the bill on WhatsApp; empty = not sent
        phones: chosen,
      }).unwrap()
      const sent = res.data.bill_sent_to
      toast.success(
        chosen.length === 0
          ? `Repair invoice ${res.data.number} created. The bill was not sent on WhatsApp.`
          : `Repair invoice ${res.data.number} created. Bill sent to ${sent} number${sent === 1 ? '' : 's'} on WhatsApp.`,
        { duration: 6000 }
      )
      onClose()
    } catch (err) {
      if (err?.data?.errors) setErrors(Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [k, v[0]])))
    }
  }

  const general = Object.entries(errors).filter(([k]) => !k.startsWith('lines.'))

  return (
    <Modal title="Repair invoice" onClose={onClose} locked={isLoading}>
      <form onSubmit={submit} className="space-y-4">
        {underWarranty && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            This machine is under warranty / AMC. Usually no charge applies; bill only parts or work not covered.
          </p>
        )}
        {general.length > 0 && <div className="text-sm text-red-600">{general.map(([k, m]) => <p key={k}>{m}</p>)}</div>}
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label mb-1.5 block">Invoice date</label>
            <input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Notes (optional)</label>
            <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className="input" />
          </div>
        </div>
        <div className="space-y-3">
          {lines.map((l, i) => (
            <div key={i} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label className="text-xs text-slate-500">Description</label>
                <input value={l.description} maxLength={255} onChange={(e) => patch(i, { description: e.target.value })} className={`input ${errors[`lines.${i}.description`] ? 'input-error' : ''}`} />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-slate-500">SAC / HSN</label>
                <input value={l.hsn_code} inputMode="numeric" onChange={(e) => patch(i, { hsn_code: e.target.value.replace(/\D/g, '').slice(0, 8) })} className={`input ${errors[`lines.${i}.hsn_code`] ? 'input-error' : ''}`} />
              </div>
              <div className="sm:col-span-1">
                <label className="text-xs text-slate-500">Qty</label>
                <input value={l.qty} inputMode="numeric" onChange={(e) => patch(i, { qty: e.target.value.replace(/\D/g, '').slice(0, 5) })} className={`input ${errors[`lines.${i}.qty`] ? 'input-error' : ''}`} />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-slate-500">Rate (₹)</label>
                <input value={l.rate} inputMode="decimal" onChange={(e) => patch(i, { rate: PRICE.fn(e.target.value) })} className={`input ${errors[`lines.${i}.rate`] ? 'input-error' : ''}`} />
              </div>
              <div className="sm:col-span-1">
                <label className="text-xs text-slate-500">GST %</label>
                <input value={l.gst_rate} inputMode="decimal" onChange={(e) => patch(i, { gst_rate: GST.fn(e.target.value) })} className="input" />
              </div>
              <div className="flex items-end justify-end sm:col-span-1">
                <button type="button" onClick={() => setLines((x) => x.filter((_, j) => j !== i))} disabled={lines.length === 1} className="btn btn-secondary btn-sm" aria-label="Remove line"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setLines((l) => [...l, { ...EMPTY }])} disabled={lines.length >= 30} className="btn btn-secondary btn-sm"><Plus size={14} /> Add line</button>
        </div>
        <div className="rounded-lg border p-3">
          <PhonePicker picker={picker} id={`bill-extra-${repair.id}`} legend="Send the bill on WhatsApp to" emptyText="No mobile number saved for this hospital or doctor. Add one below." />
          <p className="mt-2 text-xs text-slate-500">
            {chosen.length
              ? `The bill (with a link to the PDF) goes to ${chosen.length} number${chosen.length === 1 ? '' : 's'}. Untick a number to leave it out.`
              : 'No number ticked: the bill will not be sent on WhatsApp.'}
          </p>
        </div>
        <div className="flex items-center justify-between border-t pt-4">
          <span className="text-sm">Total with GST (approx.): <span className="font-semibold">{money(total)}</span></span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Back</button>
            <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Create invoice'}</button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
