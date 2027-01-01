import { useState } from 'react'
import { toastWhatsApp } from '../../lib/whatsapp'

import { useSendDispatchProofMutation } from '../../../features/dispatch/dispatchApi'
import Modal from '../ui/Modal'
import usePhonePicker, { uniqueContacts } from '../../hooks/usePhonePicker'
import PhonePicker from '../ui/PhonePicker'

const MAX = 5

/** The customer's numbers on this dispatch (mobiles only), each once. The OTP numbers are ticked; without them the OT contact and doctor. */
function suggestions(d) {
  const h = d.movement?.hospital
  const doctor = d.movement?.doctor
  const unique = uniqueContacts([
    { phone: d.otp_phone_1, label: d.otp_name_1 ? `OTP number 1 (${d.otp_name_1})` : 'OTP number 1', otp: true },
    { phone: d.otp_phone_2, label: d.otp_name_2 ? `OTP number 2 (${d.otp_name_2})` : 'OTP number 2', otp: true },
    { phone: h?.ot_contact_phone, label: `OT contact${h?.ot_contact_name ? ` (${h.ot_contact_name})` : ''}` },
    { phone: h?.phone, label: 'Hospital phone' },
    { phone: doctor?.phone, label: `Doctor${doctor?.name ? ` (${doctor.name})` : ''}` },
  ])
  const hasOtp = unique.some((c) => c.otp)
  return unique.map((c) => ({ ...c, checked: hasOtp ? Boolean(c.otp) : c.label !== 'Hospital phone' || !unique.some((x) => x.label.startsWith('OT contact')) }))
}

// Office: send the booking proof (photos and / or the note; porter / courier / other) to the customer on WhatsApp, and to any other number.
export default function SendProofModal({ dispatch: d, onClose }) {
  const picker = usePhonePicker(() => suggestions(d))
  const [error, setError] = useState('')
  const [send, { isLoading }] = useSendDispatchProofMutation()
  const { chosen } = picker

  const submit = async (e) => {
    e.preventDefault()
    const pending = picker.check()
    if (pending) return setError(pending)
    if (chosen.length === 0) return setError('Choose at least one number.')
    if (chosen.length > MAX) return setError(`At most ${MAX} numbers at a time.`)
    setError('')
    try {
      const res = await send({ id: d.id, phones: chosen }).unwrap()
      toastWhatsApp('', 'Proof', res.sent, res.failed)
      // Reached nobody: stay open, so it can be sent again
      if (res.sent === 0 && res.failed > 0) return setError('Not sent. Press Send again in a moment.')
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
          {' '}<span className="font-medium">View proof</span> button that opens
          {d.proofs.length ? ` the ${d.proofs.length} proof photo${d.proofs.length === 1 ? '' : 's'}` : ''}
          {d.proofs.length && d.proof_note ? ' and' : ''}{d.proof_note ? ' the note' : ''}.
        </p>

        <PhonePicker picker={picker} id={`proof-extra-${d.id}`} emptyText="No mobile number on this dispatch. Add one below." />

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
