import { useState } from 'react'
import toast from 'react-hot-toast'

import { useSendDispatchProofMutation } from '../../../features/dispatch/dispatchApi'
import { phoneDigits } from '../../lib/inputFilters'
import Modal from '../ui/Modal'

const MOBILE = /^[6-9]\d{9}$/
const MAX = 5

/** The customer's numbers on this dispatch (mobiles only), each once. The OTP numbers are ticked; without them the OT contact and doctor. */
function suggestions(d) {
  const h = d.movement?.hospital
  const doctor = d.movement?.doctor
  const list = [
    { phone: d.otp_phone_1, label: 'OTP number 1', otp: true },
    { phone: d.otp_phone_2, label: 'OTP number 2', otp: true },
    { phone: h?.ot_contact_phone, label: `OT contact${h?.ot_contact_name ? ` (${h.ot_contact_name})` : ''}` },
    { phone: h?.phone, label: 'Hospital phone' },
    { phone: doctor?.phone, label: `Doctor${doctor?.name ? ` (${doctor.name})` : ''}` },
  ].filter((c) => c.phone && MOBILE.test(c.phone))
  const seen = new Set()
  const unique = list.filter((c) => (seen.has(c.phone) ? false : seen.add(c.phone)))
  const hasOtp = unique.some((c) => c.otp)
  return unique.map((c) => ({ ...c, checked: hasOtp ? Boolean(c.otp) : c.label !== 'Hospital phone' || !unique.some((x) => x.label.startsWith('OT contact')) }))
}

// Office: send the booking proof photos (porter / courier / other) to the customer on WhatsApp, and to any other number.
export default function SendProofModal({ dispatch: d, onClose }) {
  const [contacts, setContacts] = useState(() => suggestions(d))
  const [extra, setExtra] = useState('')
  const [error, setError] = useState('')
  const [send, { isLoading }] = useSendDispatchProofMutation()
  const chosen = contacts.filter((c) => c.checked).map((c) => c.phone)

  const toggle = (phone) => setContacts((list) => list.map((c) => (c.phone === phone ? { ...c, checked: !c.checked } : c)))

  const addExtra = () => {
    const phone = extra.trim()
    if (!MOBILE.test(phone)) return setError('Enter a 10-digit mobile number (starting with 6, 7, 8 or 9).')
    if (contacts.some((c) => c.phone === phone)) {
      setContacts((list) => list.map((c) => (c.phone === phone ? { ...c, checked: true } : c)))
    } else {
      setContacts((list) => [...list, { phone, label: 'Added number', checked: true }])
    }
    setExtra('')
    setError('')
  }

  const submit = async (e) => {
    e.preventDefault()
    if (extra.trim()) return setError('Press "Add" to add the typed number, or clear the box.')
    if (chosen.length === 0) return setError('Choose at least one number.')
    if (chosen.length > MAX) return setError(`At most ${MAX} numbers at a time.`)
    try {
      const res = await send({ id: d.id, phones: chosen }).unwrap()
      toast.success(`Proof sent to ${res.sent} number${res.sent === 1 ? '' : 's'}.`)
      onClose()
    } catch (err) {
      const errors = err?.data?.errors
      setError((errors && Object.values(errors)[0]?.[0]) || err?.data?.message || 'Could not send. Try again.')
    }
  }

  return (
    <Modal title="Send booking proof on WhatsApp" onClose={onClose} locked={isLoading} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          The customer gets a WhatsApp message ({d.channel.label}{d.tracking_ref ? `, ref ${d.tracking_ref}` : ''}) with a
          {' '}<span className="font-medium">View proof</span> button that opens the {d.proofs.length} proof photo{d.proofs.length === 1 ? '' : 's'}.
        </p>

        <fieldset className="space-y-2">
          <legend className="label mb-1.5 block">Send to</legend>
          {contacts.length === 0 && <p className="text-sm text-slate-500">No mobile number on this dispatch. Add one below.</p>}
          {contacts.map((c) => (
            <label key={c.phone} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={c.checked} onChange={() => toggle(c.phone)} />
              <span className="font-medium text-slate-900">{c.phone}</span>
              <span className="text-slate-500">· {c.label}</span>
            </label>
          ))}
        </fieldset>

        <div>
          <label htmlFor={`proof-extra-${d.id}`} className="label mb-1.5 block">Another number</label>
          <div className="flex gap-2">
            <input
              id={`proof-extra-${d.id}`}
              value={extra}
              inputMode="numeric"
              onChange={(e) => setExtra(phoneDigits(e.target.value))}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addExtra() } }}
              placeholder="10-digit mobile"
              className="input"
            />
            <button type="button" onClick={addExtra} className="btn btn-secondary">Add</button>
          </div>
        </div>

        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Cancel</button>
          <button type="submit" disabled={isLoading || chosen.length === 0} className="btn btn-primary">
            {isLoading ? 'Sending...' : `Send to ${chosen.length} number${chosen.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </form>
    </Modal>
  )
}
