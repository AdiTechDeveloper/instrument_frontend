import { useState } from 'react'
import useFocusFirstError from '../../hooks/useFocusFirstError'
import { Link } from 'react-router-dom'
import { Camera, CheckCircle2, KeyRound, ListChecks, MapPin, Phone, ScanLine, Send } from 'lucide-react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import SendProofModal from './SendProofModal'
import PickupUnitsModal from './PickupUnitsModal'
import SwapUnitModal from './SwapUnitModal'
import { phoneDigits } from '../../lib/inputFilters'
import UnitStatusBadge from '../inventory/UnitStatusBadge'
import { formatDateTime } from '../../lib/download'
import { DISPATCH_STATUS_CLASS as STATUS_CLASS, dispatchStatusLabel, pickupChoices } from '../../lib/dispatch'
import {
  useCancelDispatchMutation,
  useChangePickupUnitsMutation,
  useCollectDispatchMutation,
  useGenerateOtpMutation,
  useMarkDeliveredDispatchMutation,
  useOverrideDispatchMutation,
  useReceivedDispatchMutation,
  useUploadProofsMutation,
  useVerifyOtpMutation,
} from '../../../features/dispatch/dispatchApi'
import SearchSelect from '../ui/SearchSelect'

const errorOf = (err) => {
  const errors = err?.data?.errors
  return errors ? Object.values(errors)[0]?.[0] : err?.data?.message
}

function ReasonModal({ title, label, confirmText, danger, withReturnTo, loading, onConfirm, onClose }) {
  const [reason, setReason] = useState('')
  const [returnTo, setReturnTo] = useState('')
  const [error, setError] = useState('')
  useFocusFirstError(error)

  return (
    <Modal title={title} onClose={onClose} locked={loading} size="sm">
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (reason.trim().length < 5) return setError('Write at least 5 characters.')
          const msg = await onConfirm(reason.trim(), returnTo || undefined)
          if (msg) setError(msg)
        }}
        className="space-y-4"
      >
        <div>
          <label className="label mb-1.5 block">{label}</label>
          <textarea rows={3} maxLength={500} value={reason} onChange={(e) => (setReason(e.target.value), setError(''))} className={`input ${error ? 'input-error' : ''}`} />
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
        {withReturnTo && (
          <div>
            <label className="label mb-1.5 block">Unit goes back to</label>
            <SearchSelect value={returnTo} onChange={(e) => setReturnTo(e.target.value)} className="input">
              <option value="">Where it was before (default)</option>
              <option value="in_stock">In stock</option>
              <option value="reserved">Reserved (try again later)</option>
              <option value="under_repair">Under repair</option>
            </SearchSelect>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={loading} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={loading} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}>
            {loading ? 'Saving...' : confirmText}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/**
 * One delivery / pickup and everything done on it. The buttons come from the backend's "can":
 * - Delivery to a hospital: OTP (to the dispatch numbers, or a number typed in "Other number").
 * - Delivery to a vendor: no OTP; "Mark delivered" (in-house: handed over; others: after confirming by phone).
 * - Pickup: by scanning the label (Scan page). OTP only when the label is torn. Courier / porter: office "Mark collected".
 * - Repair pickup (customer's machine): no OTP. Scan what has our label; "Mark collected" for machines not known yet.
 * mobile = big buttons and the hospital's address / phone for the My jobs page.
 */
export default function DispatchCard({ dispatch: d, mobile = false, showMovementLink = false }) {
  const [code, setCode] = useState('')
  const [modal, setModal] = useState(null) // 'override' | 'cancel' | 'delivered' | 'send_proof' | 'units' | 'swap'
  const hasNumbers = Boolean(d.otp_phone_1 || d.otp_phone_2)
  const [otherOn, setOtherOn] = useState(false)
  const [otherPhone, setOtherPhone] = useState('')
  const [otherName, setOtherName] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const useOther = otherOn || !hasNumbers

  const [generateOtp, otpState] = useGenerateOtpMutation()
  const [verifyOtp, verifyState] = useVerifyOtpMutation()
  const [overrideDispatch, overrideState] = useOverrideDispatchMutation()
  const [cancelDispatch, cancelState] = useCancelDispatchMutation()
  const [collectDispatch, collectState] = useCollectDispatchMutation()
  const [changeUnits, changeState] = useChangePickupUnitsMutation()
  const [markDelivered, markDeliveredState] = useMarkDeliveredDispatchMutation()
  const [receivedDispatch, receivedState] = useReceivedDispatchMutation()
  const [uploadProofs, uploadState] = useUploadProofsMutation()

  const active = d.status === 'pending' || d.status === 'in_transit'
  const otpActive = d.otp?.active
  const m = d.movement
  const place = m?.hospital ?? null
  const btn = mobile ? 'btn' : 'btn btn-sm'

  const run = async (fn, success) => {
    try {
      const res = await fn()
      toast.success(res?.message ?? success)
      return null
    } catch (err) {
      const msg = errorOf(err)
      if (err?.status === 422 && msg) toast.error(msg)
      return msg ?? 'Something went wrong.'
    }
  }

  const onGenerate = async () => {
    let phone
    if (useOther) {
      phone = otherPhone.trim()
      if (!/^[6-9]\d{9}$/.test(phone)) {
        setPhoneError('Enter a 10-digit mobile number.')
        document.getElementById(`otp-phone-${d.id}`)?.focus()
        return
      }
    }
    if (useOther && !otherName.trim()) {
      setPhoneError('Enter the name of the person of this number.')
      document.getElementById(`otp-name-${d.id}`)?.focus()
      return
    }
    setPhoneError('')
    const err = await run(() => generateOtp({ id: d.id, phone, name: useOther ? otherName.trim() : undefined }).unwrap(), 'OTP sent.')
    if (err && useOther) setPhoneError(err)
  }
  const isPickup = d.direction === 'pickup'
  // Pickup: the machines on its list that are already scanned (in hand).
  const listed = d.unit_ids ? (m?.units ?? []).filter((u) => d.unit_ids.includes(u.id)) : []
  const scanned = listed.filter((u) => u.status.value === 'pickup_in_transit')
  const onVerify = async (e) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return toast.error('Enter the 6-digit OTP.')
    const err = await run(() => verifyOtp({ id: d.id, code }).unwrap(), d.direction === 'deliver' ? 'Delivered.' : 'Collected.')
    if (!err) setCode('')
  }
  const onUpload = (files) => {
    if (!files?.length) return
    const fd = new FormData()
    Array.from(files).forEach((f) => fd.append('proofs[]', f))
    run(() => uploadProofs({ id: d.id, formData: fd }).unwrap(), 'Photo uploaded.')
  }

  return (
    <div className={`rounded-xl border bg-white ${mobile ? 'p-4' : 'p-4'} space-y-3`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{d.direction === 'deliver' ? 'Delivery' : 'Pickup'} #{d.id}</span>
            <span className={`badge ${STATUS_CLASS[d.status]}`}>{dispatchStatusLabel(d)}</span>
            <span className="badge badge-gray">{d.channel.label}</span>
            {m && <span className="text-xs text-slate-500">{m.type.label}</span>}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {d.assigned_user ? `Assigned to ${d.assigned_user.name}` : d.tracking_ref ? `Ref: ${d.tracking_ref}` : ''}
            {d.assigned_user && d.tracking_ref ? ` · Ref: ${d.tracking_ref}` : ''}
          </div>
        </div>
        {showMovementLink && m && (
          <Link to={`/movements/${m.id}`} className="link-action text-sm">Open {m.type.label.toLowerCase()} →</Link>
        )}
      </div>

      {mobile && (place || m?.vendor) && (
        <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
          <div className="font-medium">{place?.name ?? m.vendor}</div>
          {place?.address && (
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(`${place.name} ${place.address}`)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-slate-600"
            >
              <MapPin size={14} /> {place.address}
            </a>
          )}
          {[place?.ot_contact_phone && [place.ot_contact_name ?? 'OT contact', place.ot_contact_phone], m?.doctor?.phone && [m.doctor.name, m.doctor.phone], place?.phone && ['Hospital', place.phone]]
            .filter(Boolean)
            .map(([who, phone]) => (
              <a key={phone + who} href={`tel:${phone}`} className="flex items-center gap-1 text-brand-700">
                <Phone size={14} /> {who}: {phone}
              </a>
            ))}
        </div>
      )}
      {!mobile && place && <div className="text-sm text-slate-600">{place.name}{place.city ? `, ${place.city}` : ''}</div>}

      {m?.units?.length > 0 && (
        <ul className="space-y-1 text-sm">
          {(d.unit_ids ? m.units.filter((u) => d.unit_ids.includes(u.id)) : m.units).map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-2">
              <span className="font-mono">{u.serial_no}</span>
              <span className="text-slate-600">{u.product}</span>
              {u.mfr_serial_no && <span className="text-xs text-slate-500">Mfr {u.mfr_serial_no}</span>}
              <UnitStatusBadge status={u.status} />
            </li>
          ))}
        </ul>
      )}

      {m?.to_identify?.length > 0 && (
        <ul className="space-y-1 text-sm">
          {m.to_identify.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-2">
              <span className="badge bg-amber-50 text-amber-700">No label yet</span>
              <span className="text-slate-600">{[i.product, i.description].filter(Boolean).join(' · ') || 'Machine'}</span>
              {i.collected && <span className="badge badge-gray">Collected</span>}
            </li>
          ))}
        </ul>
      )}

      {d.repair_pickup && active && (
        <p className="rounded-lg bg-sky-50 p-3 text-sm text-sky-800">
          No OTP for a repair pickup. {d.can.scan_collect ? 'Scan the machines that have our label, or tick' : 'Tick'} &ldquo;Mark collected&rdquo;
          {m?.to_identify?.length ? ' once the machines without a label are in hand.' : ' once everything is in hand.'}
        </p>
      )}

      {(d.otp_phone_1 || d.otp_phone_2) && !d.repair_pickup && (
        <div className="text-xs text-slate-500">
          OTP to:{' '}
          {[[d.otp_phone_1, d.otp_name_1], [d.otp_phone_2, d.otp_name_2]]
            .filter(([p]) => p)
            .map(([p, n]) => (n ? `${n} (${p})` : p))
            .join(', ')}
        </div>
      )}

      {d.otp && active && (
        <div className="text-xs text-slate-500">
          {otpActive
            ? `OTP sent${d.otp.sent_to ? ` to ${d.otp.sent_to}` : ''} ${formatDateTime(d.otp.sent_at)} · expires ${new Date(d.otp.expires_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} · ${d.otp.attempts_left} attempt(s) left`
            : 'Last OTP is no longer valid. Generate a new one.'}
        </div>
      )}

      {/* Delivery to a vendor: no OTP, just tick */}
      {d.can.mark_delivered && (
        <div className="space-y-2 rounded-lg bg-sky-50 p-3 text-sm">
          <p className="text-sky-800">
            {d.channel.value === 'in_house'
              ? 'No OTP for a repair vendor. Tick after handing the machine over at the vendor.'
              : 'No OTP for a repair vendor. Call the vendor, confirm they received it, then tick.'}
          </p>
          <button onClick={() => setModal('delivered')} className={`${btn} btn-primary`}>
            <CheckCircle2 size={14} /> Mark delivered
          </button>
        </div>
      )}

      {/* Pickup: collect by scanning the label */}
      {d.can.scan_collect && (
        <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
          <p className="text-slate-700">
            {d.channel.value === 'in_house'
              ? "Collect by scanning each machine's QR label on the Scan page. No message goes to the customer. "
              : 'When the parcel reaches the office, scan each machine on the Scan page and tap "Received at office". No OTP, no message to the customer. '}
            {d.channel.value === 'in_house' && (d.can.otp ? 'Use the OTP only if a label is damaged.' : 'If a label is damaged, use "Mark collected".')}
          </p>
          <Link to="/scan" className={`${btn} btn-primary`}>
            <ScanLine size={14} /> Scan to collect
          </Link>
        </div>
      )}

      {/* Pickup: the person at the hospital decides what is taken (scan adds a machine; untick what stays) */}
      {d.can.change_units && (pickupChoices(d).length > 1 || scanned.length > 0) && (
        <div className="space-y-2 rounded-lg bg-amber-50 p-3 text-sm">
          <p className="text-amber-900">
            {scanned.length > 0
              ? `${scanned.length} of ${listed.length} scanned. If the rest stays at the hospital, finish the pickup with the scanned ones.`
              : 'Not sure what to bring back? At the hospital scan what you take (a machine of this job joins the pickup), or change the list here.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {scanned.length > 0 && scanned.length < listed.length && (
              <button
                onClick={() => run(() => changeUnits({ id: d.id, unit_ids: scanned.map((u) => u.id) }).unwrap(), 'Pickup done with the scanned machines.')}
                disabled={changeState.isLoading}
                className={`${btn} btn-primary`}
              >
                <CheckCircle2 size={14} /> {changeState.isLoading ? 'Saving...' : `Finish pickup (${scanned.length} scanned)`}
              </button>
            )}
            <button onClick={() => setModal('units')} className={`${btn} btn-secondary`}>
              <ListChecks size={14} /> Change machines
            </button>
          </div>
        </div>
      )}

      {/* OTP: assigned staff (in-house) or the office. Optional on a pickup. */}
      {d.can.act && (
        <div className="space-y-2">
          {d.can.otp && otpActive && (
            <form onSubmit={onVerify} className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6-digit OTP"
                className={`input font-mono tracking-widest ${mobile ? 'text-lg' : ''}`}
              />
              <button type="submit" disabled={verifyState.isLoading} className={`${btn} btn-primary whitespace-nowrap`}>
                {verifyState.isLoading ? 'Checking...' : 'Verify'}
              </button>
            </form>
          )}

          {d.can.otp && (
            <div className="space-y-1">
              {hasNumbers && (
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input type="checkbox" checked={otherOn} onChange={(e) => (setOtherOn(e.target.checked), setPhoneError(''))} />
                  Send the OTP to another number
                </label>
              )}
              {useOther && (
                <div>
                  <input
                    id={`otp-phone-${d.id}`}
                    value={otherPhone}
                    onChange={(e) => (setOtherPhone(phoneDigits(e.target.value)), setPhoneError(''))}
                    inputMode="numeric"
                    placeholder="10-digit mobile for the OTP"
                    className={`input max-w-xs ${phoneError ? 'input-error' : ''}`}
                  />
                  <input
                    id={`otp-name-${d.id}`}
                    value={otherName}
                    onChange={(e) => (setOtherName(e.target.value), setPhoneError(''))}
                    maxLength={60}
                    aria-label="Name of the person"
                    placeholder="Name of the person (needed)"
                    className="input mt-2 max-w-xs"
                  />
                  {phoneError && <p className="mt-1 text-xs text-red-600">{phoneError}</p>}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {d.can.otp && (
              <button
                onClick={onGenerate}
                disabled={otpState.isLoading}
                className={`${btn} ${otpActive || isPickup ? 'btn-secondary' : 'btn-primary'}`}
              >
                <KeyRound size={14} />{' '}
                {otpState.isLoading ? 'Sending...' : otpActive ? 'Resend OTP' : isPickup ? 'Label damaged? Send OTP' : 'Generate OTP'}
              </button>
            )}
            {d.can.proofs !== false && (
              <label className={`${btn} btn-secondary cursor-pointer ${uploadState.isLoading ? 'opacity-50' : ''}`}>
                <Camera size={14} /> {uploadState.isLoading ? 'Uploading...' : 'Upload proof'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  multiple
                  className="hidden"
                  disabled={uploadState.isLoading}
                  onChange={(e) => {
                    onUpload(e.target.files)
                    e.target.value = ''
                  }}
                />
              </label>
            )}
            {d.can.mark_collected && (
              <button
                onClick={() => run(() => collectDispatch(d.id).unwrap(), 'Marked collected.')}
                disabled={collectState.isLoading}
                className={`${btn} btn-secondary`}
              >
                {collectState.isLoading ? 'Saving...' : d.repair_pickup ? 'Mark collected' : 'Mark collected (no scan)'}
              </button>
            )}
          </div>
        </div>
      )}

      {(d.can.override || d.can.cancel || d.can.received || d.can.swap) && (
        <div className="flex flex-wrap gap-2 border-t pt-3">
          {d.can.received && (
            <button onClick={() => run(() => receivedDispatch(d.id).unwrap(), 'Received at office.')} disabled={receivedState.isLoading} className="btn btn-primary btn-sm">
              {receivedState.isLoading ? 'Saving...' : 'Received at office'}
            </button>
          )}
          {d.can.swap && (
            <button onClick={() => setModal('swap')} className="btn btn-secondary btn-sm">Another machine came?</button>
          )}
          {d.can.override && (
            <button onClick={() => setModal('override')} className="btn btn-secondary btn-sm">Complete without OTP</button>
          )}
          {d.can.cancel && (
            <button onClick={() => setModal('cancel')} className="btn btn-secondary btn-sm text-red-600">Cancel / failed</button>
          )}
        </div>
      )}

      {d.status === 'delivered' && (
        <div className="text-xs text-slate-500">
          {dispatchStatusLabel(d)} {formatDateTime(d.delivered_at)} by {d.confirmed_by ?? '-'} (
          {d.confirmation_method === 'otp'
            ? 'OTP'
            : d.confirmation_method === 'override'
              ? `override: ${d.override_reason}`
              : d.confirmation_method === 'manual'
                ? 'confirmed by staff / phone'
                : d.confirmation_method === 'office'
                  ? 'received at office'
                  : d.confirmation_method === 'scan'
                    ? 'label scanned'
                    : d.confirmation_method})
        </div>
      )}
      {d.status === 'cancelled' && d.cancel_reason && <div className="text-xs text-slate-500">Reason: {d.cancel_reason}</div>}

      {d.proof_note && (
        <div className="whitespace-pre-line rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
          <span className="font-medium">Note:</span> {d.proof_note}
        </div>
      )}

      {(d.proofs?.length > 0 || d.proof_note) && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {(d.proofs ?? []).map((p) => (
              <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="block h-16 w-16 overflow-hidden rounded-lg border">
                <img src={p.url} alt="Proof" className="h-full w-full object-cover" loading="lazy" />
              </a>
            ))}
          </div>
          {(d.can.send_proof || d.proof_sent) && (
            <div className="flex flex-wrap items-center gap-2">
              {d.can.send_proof && (
                <button type="button" onClick={() => setModal('send_proof')} className={`${btn} btn-secondary inline-flex items-center gap-1.5`}>
                  <Send size={14} aria-hidden /> {d.proof_sent ? 'Send proof again' : 'Send proof to customer'}
                </button>
              )}
              {d.proof_sent && (
                <span className="text-xs text-slate-500">Proof sent {formatDateTime(d.proof_sent.at)} to {d.proof_sent.to.join(', ')}</span>
              )}
            </div>
          )}
        </div>
      )}

      {modal === 'send_proof' && <SendProofModal dispatch={d} onClose={() => setModal(null)} />}
      {modal === 'units' && <PickupUnitsModal dispatch={d} onClose={() => setModal(null)} />}
      {modal === 'swap' && <SwapUnitModal dispatch={d} onClose={() => setModal(null)} />}

      {modal === 'override' && (
        <ReasonModal
          title="Complete without OTP"
          label="Why is the OTP not possible?"
          confirmText={d.direction === 'deliver' ? 'Mark delivered' : 'Mark collected'}
          loading={overrideState.isLoading}
          onClose={() => setModal(null)}
          onConfirm={async (reason) => {
            const err = await run(() => overrideDispatch({ id: d.id, reason }).unwrap(), 'Completed with override.')
            if (!err) setModal(null)
            return err
          }}
        />
      )}
      {modal === 'delivered' && (
        <Modal title="Mark delivered to vendor" onClose={() => setModal(null)} locked={markDeliveredState.isLoading} size="sm">
          <p className="text-sm text-slate-600">
            {d.channel.value === 'in_house'
              ? 'Confirm that the machine was handed over at the vendor.'
              : 'Confirm that you called the vendor and they have received the machine.'}
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} disabled={markDeliveredState.isLoading} className="btn btn-secondary">Back</button>
            <button
              type="button"
              disabled={markDeliveredState.isLoading}
              onClick={async () => {
                const err = await run(() => markDelivered(d.id).unwrap(), 'Marked delivered.')
                if (!err) setModal(null)
              }}
              className="btn btn-primary"
            >
              {markDeliveredState.isLoading ? 'Saving...' : 'Yes, delivered'}
            </button>
          </div>
        </Modal>
      )}
      {modal === 'cancel' && (
        <ReasonModal
          title={d.direction === 'deliver' ? 'Cancel / failed delivery' : 'Cancel pickup'}
          label="Reason"
          confirmText="Cancel dispatch"
          danger
          withReturnTo={d.direction === 'deliver'}
          loading={cancelState.isLoading}
          onClose={() => setModal(null)}
          onConfirm={async (reason, returnTo) => {
            const err = await run(() => cancelDispatch({ id: d.id, reason, return_to: returnTo }).unwrap(), 'Dispatch cancelled.')
            if (!err) setModal(null)
            return err
          }}
        />
      )}
    </div>
  )
}
