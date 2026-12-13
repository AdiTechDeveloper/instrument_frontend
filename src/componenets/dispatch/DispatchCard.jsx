import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, KeyRound, MapPin, Phone } from 'lucide-react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import UnitStatusBadge from '../inventory/UnitStatusBadge'
import { formatDateTime } from '../../lib/download'
import { DISPATCH_STATUS_CLASS as STATUS_CLASS, dispatchStatusLabel } from '../../lib/dispatch'
import {
  useCancelDispatchMutation,
  useCollectDispatchMutation,
  useGenerateOtpMutation,
  useOverrideDispatchMutation,
  useReceivedDispatchMutation,
  useUploadProofsMutation,
  useVerifyOtpMutation,
} from '../../../features/dispatch/dispatchApi'

const errorOf = (err) => {
  const errors = err?.data?.errors
  return errors ? Object.values(errors)[0]?.[0] : err?.data?.message
}

function ReasonModal({ title, label, confirmText, danger, withReturnTo, loading, onConfirm, onClose }) {
  const [reason, setReason] = useState('')
  const [returnTo, setReturnTo] = useState('')
  const [error, setError] = useState('')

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
            <select value={returnTo} onChange={(e) => setReturnTo(e.target.value)} className="input">
              <option value="">Where it was before (default)</option>
              <option value="in_stock">In stock</option>
              <option value="reserved">Reserved (try again later)</option>
              <option value="under_repair">Under repair</option>
            </select>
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
 * Ek delivery/pickup aur uske saare kaam: OTP generate/resend/verify, proof upload,
 * mark collected, admin override, cancel, received at office. Buttons backend ke "can" se aate hain.
 * mobile = My jobs page ke liye bade buttons aur hospital ka address/phone.
 */
export default function DispatchCard({ dispatch: d, mobile = false, showMovementLink = false }) {
  const [code, setCode] = useState('')
  const [modal, setModal] = useState(null) // 'override' | 'cancel'

  const [generateOtp, otpState] = useGenerateOtpMutation()
  const [verifyOtp, verifyState] = useVerifyOtpMutation()
  const [overrideDispatch, overrideState] = useOverrideDispatchMutation()
  const [cancelDispatch, cancelState] = useCancelDispatchMutation()
  const [collectDispatch, collectState] = useCollectDispatchMutation()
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

  const onGenerate = () => run(() => generateOtp(d.id).unwrap(), 'OTP sent.')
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
              <UnitStatusBadge status={u.status} />
            </li>
          ))}
        </ul>
      )}

      {(d.otp_phone_1 || d.otp_phone_2) && (
        <div className="text-xs text-slate-500">OTP to: {[d.otp_phone_1, d.otp_phone_2].filter(Boolean).join(', ')}</div>
      )}

      {d.otp && active && (
        <div className="text-xs text-slate-500">
          {otpActive
            ? `OTP sent ${formatDateTime(d.otp.sent_at)} · expires ${new Date(d.otp.expires_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} · ${d.otp.attempts_left} attempt(s) left`
            : 'Last OTP is no longer valid. Generate a new one.'}
        </div>
      )}

      {/* OTP: assigned staff (in-house) ya office */}
      {d.can.act && (
        <div className="space-y-2">
          {otpActive && (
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
          <div className="flex flex-wrap gap-2">
            <button onClick={onGenerate} disabled={otpState.isLoading} className={`${btn} ${otpActive ? 'btn-secondary' : 'btn-primary'}`}>
              <KeyRound size={14} /> {otpState.isLoading ? 'Sending...' : otpActive ? 'Resend OTP' : 'Generate OTP'}
            </button>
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
            {d.direction === 'pickup' && (
              <button
                onClick={() => run(() => collectDispatch(d.id).unwrap(), 'Marked collected.')}
                disabled={collectState.isLoading}
                className={`${btn} btn-secondary`}
              >
                {collectState.isLoading ? 'Saving...' : 'Mark collected'}
              </button>
            )}
          </div>
        </div>
      )}

      {(d.can.override || d.can.cancel || d.can.received) && (
        <div className="flex flex-wrap gap-2 border-t pt-3">
          {d.can.received && (
            <button onClick={() => run(() => receivedDispatch(d.id).unwrap(), 'Received at office.')} disabled={receivedState.isLoading} className="btn btn-primary btn-sm">
              {receivedState.isLoading ? 'Saving...' : 'Received at office'}
            </button>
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
          {d.confirmation_method === 'otp' ? 'OTP' : d.confirmation_method === 'override' ? `override: ${d.override_reason}` : d.confirmation_method})
        </div>
      )}
      {d.status === 'cancelled' && d.cancel_reason && <div className="text-xs text-slate-500">Reason: {d.cancel_reason}</div>}

      {d.proofs?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {d.proofs.map((p) => (
            <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="block h-16 w-16 overflow-hidden rounded-lg border">
              <img src={p.url} alt="Proof" className="h-full w-full object-cover" loading="lazy" />
            </a>
          ))}
        </div>
      )}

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
