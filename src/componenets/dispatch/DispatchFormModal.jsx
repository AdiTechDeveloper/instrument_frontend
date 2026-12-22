import { useState } from 'react'
import useFocusFirstError from '../../hooks/useFocusFirstError'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import { phoneDigits } from '../../lib/inputFilters'
import { useGetDeliveryChannelsQuery } from '../../../features/settings/settingsApi'
import {
  useCreateDispatchMutation,
  useGetActiveUserOptionsQuery,
  useGetDispatchDefaultsQuery,
} from '../../../features/dispatch/dispatchApi'

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function FieldError({ error }) {
  return error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null
}

/**
 * New delivery or pickup. Pass movementId (for any movement) or unitId (pickup of a machine the customer has:
 * the backend creates the "return" movement itself).
 * In-house: a staff member must be assigned. Porter / courier / other (with its name): tracking ref + at least one proof photo.
 */
export default function DispatchFormModal(props) {
  const { movementId, unitId, direction, title, onClose } = props
  const { data: defaults, isFetching } = useGetDispatchDefaultsQuery(movementId ? { movement_id: movementId } : { unit_id: unitId })

  // Build the form only after the default OTP numbers arrive, so they can be its initial values
  if (isFetching || !defaults) {
    return (
      <Modal title={title ?? (direction === 'deliver' ? 'New delivery' : 'Schedule pickup')} onClose={onClose}>
        <p className="text-sm text-slate-500">Loading...</p>
      </Modal>
    )
  }

  return <DispatchForm {...props} defaults={defaults} />
}

// pickupUnits: units of the movement that can be picked up now. With more than 1 you can choose (partial return).
// noOtp: no OTP for a repair vendor (deliver or pickup) or a repair pickup, so the OTP number boxes are hidden
// repairPickup: customer's machines for repair; toIdentify: its machines not known yet (collected with a tick);
// standbyToDeliver: the job's standby units that can go out in the same trip (that delivery needs the OTP)
// failedToPickup: replacement standby delivery: the failed units that can come back in the same trip
function DispatchForm({
  movementId, unitId, direction, title, onClose, onCreated, defaults,
  pickupUnits = [], noOtp = false, repairPickup = false, toIdentify = [], standbyToDeliver = [], failedToPickup = [],
}) {
  const { data: channels } = useGetDeliveryChannelsQuery()
  const { data: users } = useGetActiveUserOptionsQuery()
  const [createDispatch, { isLoading }] = useCreateDispatchMutation()

  const [channel, setChannel] = useState('in_house')
  const [assignee, setAssignee] = useState('')
  const [trackingRef, setTrackingRef] = useState('')
  const [channelName, setChannelName] = useState('')
  // Hospital OT contact + doctor numbers prefilled (can be changed)
  const [phone1, setPhone1] = useState(phoneDigits(defaults.data?.otp_phone_1))
  const [phone2, setPhone2] = useState(phoneDigits(defaults.data?.otp_phone_2))
  const [proofs, setProofs] = useState([])
  const [errors, setErrors] = useState({})
  useFocusFirstError(errors)
  // Pickup (partial return) or a repair job delivery (some machines back): choose when there are 2+ units
  const choosable = pickupUnits.length > 1
  const [chosen, setChosen] = useState(() => pickupUnits.map((u) => u.id))

  const inHouse = channel === 'in_house'
  const [withStandby, setWithStandby] = useState(standbyToDeliver.length > 0)
  const standbyTrip = withStandby && standbyToDeliver.length > 0
  const [withFailed, setWithFailed] = useState(failedToPickup.length > 0)
  const failedTrip = withFailed && failedToPickup.length > 0
  // Courier / porter pickup: no OTP (the office receives it by scanning). Standby going in the same trip: OTP numbers for it.
  const withOtp = (!noOtp && (direction !== 'pickup' || inHouse)) || standbyTrip

  const pickFiles = (fileList) => {
    const files = Array.from(fileList ?? [])
    if (files.some((f) => !PHOTO_TYPES.includes(f.type))) return setErrors((e) => ({ ...e, proofs: 'Only JPG, PNG or WEBP photos.' }))
    if (files.some((f) => f.size > 5 * 1024 * 1024)) return setErrors((e) => ({ ...e, proofs: 'Each photo must be 5 MB or smaller.' }))
    if (proofs.length + files.length > 10) return setErrors((e) => ({ ...e, proofs: 'At most 10 photos.' }))
    setErrors((e) => ({ ...e, proofs: undefined }))
    setProofs((p) => [...p, ...files])
  }

  const submit = async (ev) => {
    ev.preventDefault()
    const e = {}
    if (inHouse && !assignee) e.assigned_user_id = 'Assign a staff member.'
    if (channel === 'other' && !channelName.trim()) e.channel_name = 'Enter the name of the channel (for example the cargo or transport company).'
    if (!inHouse && !trackingRef.trim()) e.tracking_ref = 'Enter the booking / tracking reference.'
    if (!inHouse && proofs.length === 0) e.proofs = 'Upload at least one proof photo (booking screenshot or receipt).'
    if (withOtp) {
      const bad = 'Enter a 10-digit mobile number (starting with 6, 7, 8 or 9)'
      if (phone1 && !/^[6-9]\d{9}$/.test(phone1)) e.otp_phone_1 = bad
      if (phone2 && !/^[6-9]\d{9}$/.test(phone2)) e.otp_phone_2 = bad
    }
    if (withOtp && phone1.trim() && phone1.trim() === phone2.trim()) e.otp_phone_2 = 'The two OTP numbers must be different.'
    if (choosable && chosen.length === 0) e.unit_ids = direction === 'pickup' ? 'Choose at least one unit to pick up.' : 'Choose at least one machine to send.'
    setErrors(e)
    if (Object.keys(e).length) return

    const fd = new FormData()
    if (movementId) fd.append('movement_id', movementId)
    if (unitId) fd.append('unit_id', unitId)
    fd.append('direction', direction)
    fd.append('channel', channel)
    if (channel === 'other') fd.append('channel_name', channelName.trim())
    if (inHouse) fd.append('assigned_user_id', assignee)
    if (trackingRef.trim()) fd.append('tracking_ref', trackingRef.trim())
    if (withOtp && phone1.trim()) fd.append('otp_phone_1', phone1.trim())
    if (withOtp && phone2.trim()) fd.append('otp_phone_2', phone2.trim())
    proofs.forEach((f) => fd.append('proofs[]', f))
    // Send only when some units are chosen; all chosen = full pickup
    if (choosable && chosen.length < pickupUnits.length) chosen.forEach((id) => fd.append('unit_ids[]', id))
    if (standbyTrip) fd.append('with_standby', '1')
    if (failedTrip) fd.append('with_failed_pickup', '1')

    try {
      const res = await createDispatch(fd).unwrap()
      toast.success(direction === 'deliver' ? (failedTrip ? 'Delivery and pickup of the failed unit scheduled (one trip).' : 'Delivery created. Unit is out for delivery.') : standbyTrip ? 'Pickup and standby delivery scheduled (one trip).' : 'Pickup scheduled.')
      onCreated?.(res.data)
      onClose()
    } catch (err) {
      const fieldErrors = err?.data?.errors
      if (fieldErrors) {
        const mapped = {}
        Object.entries(fieldErrors).forEach(([k, m]) => {
          mapped[k.startsWith('proofs') ? 'proofs' : k.startsWith('unit_ids') ? 'unit_ids' : k] = m[0]
        })
        setErrors(mapped)
        // Errors such as movement / direction do not belong to any field
        const general = mapped.movement ?? mapped.direction ?? mapped.unit_id ?? mapped.with_standby ?? mapped.with_failed_pickup
        if (general) toast.error(general)
      }
    }
  }

  return (
    <Modal title={title ?? (direction === 'deliver' ? 'New delivery' : 'Schedule pickup')} onClose={onClose} locked={isLoading}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {defaults?.data?.hospital && (
          <p className="text-sm text-slate-600">
            {direction === 'deliver' ? 'To' : 'From'}: <span className="font-medium">{defaults.data.hospital.name}</span>
            {defaults.data.hospital.city ? `, ${defaults.data.hospital.city}` : ''}
          </p>
        )}

        {toIdentify.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium">Also collect (not identified yet, no label):</p>
            <ul className="mt-1 list-disc pl-5">
              {toIdentify.map((i) => (
                <li key={i.id}>{[i.product, i.description].filter(Boolean).join(' · ') || 'Machine'}</li>
              ))}
            </ul>
          </div>
        )}

        {choosable && (
          <div>
            <label className="label mb-1.5 block">{direction === 'pickup' ? 'Units to pick up' : 'Machines to send back'}</label>
            <div className="space-y-1 rounded-lg border p-3">
              {pickupUnits.map((u) => (
                <label key={u.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={chosen.includes(u.id)}
                    onChange={(e) => setChosen((c) => (e.target.checked ? [...c, u.id] : c.filter((x) => x !== u.id)))}
                  />
                  <span className="font-mono">{u.serial_no}</span>
                  <span className="text-slate-600">{u.product}</span>
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {direction === 'pickup' ? 'The rest stay at the hospital and can be picked up later.' : 'The rest stay here and can be sent later.'}
            </p>
            <FieldError error={errors.unit_ids} />
          </div>
        )}

        <div>
          <label className="label mb-1.5 block">Channel</label>
          <select value={channel} onChange={(e) => setChannel(e.target.value)} className="input">
            {(channels?.data ?? [{ value: 'in_house', label: 'In-house staff' }]).map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>

        {channel === 'other' && (
          <div>
            <label htmlFor="dispatch-channel-name" className="label mb-1.5 block">Which channel?</label>
            <input
              id="dispatch-channel-name"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              maxLength={60}
              placeholder="e.g. Shree Cargo, bus parcel, transport name"
              className={`input ${errors.channel_name ? 'input-error' : ''}`}
            />
            <FieldError error={errors.channel_name} />
          </div>
        )}

        {inHouse ? (
          <div>
            <label className="label mb-1.5 block">Assign to</label>
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={`input ${errors.assigned_user_id ? 'input-error' : ''}`}>
              <option value="">Select staff</option>
              {(users?.data ?? []).map((u) => (
                <option key={u.value} value={u.value}>{u.label}</option>
              ))}
            </select>
            <FieldError error={errors.assigned_user_id} />
          </div>
        ) : (
          <div>
            <label className="label mb-1.5 block">Booking / tracking reference</label>
            <input value={trackingRef} onChange={(e) => setTrackingRef(e.target.value)} maxLength={100} className={`input ${errors.tracking_ref ? 'input-error' : ''}`} />
            <FieldError error={errors.tracking_ref} />
          </div>
        )}

        {repairPickup && (
          <p className="rounded-lg bg-sky-50 p-3 text-xs text-sky-800">
            No OTP for a repair pickup. Staff scan the machines that have our label and tick &ldquo;Mark collected&rdquo; for the rest.
          </p>
        )}
        {standbyToDeliver.length > 0 && (
          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-sm">
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={withStandby} onChange={(e) => setWithStandby(e.target.checked)} className="mt-0.5" />
              <span>
                <span className="font-medium">Deliver the standby in the same trip</span>
                <span className="block text-xs text-slate-600">
                  {standbyToDeliver.map((u) => `${u.serial_no} ${u.product ?? ''}`.trim()).join(', ')} · the delivery is confirmed with the customer&rsquo;s OTP.
                </span>
              </span>
            </label>
          </div>
        )}
        {failedToPickup.length > 0 && (
          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-sm">
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={withFailed} onChange={(e) => setWithFailed(e.target.checked)} className="mt-0.5" />
              <span>
                <span className="font-medium">Pick up the failed unit in the same trip</span>
                <span className="block text-xs text-slate-600">
                  {failedToPickup.map((u) => `${u.serial_no} ${u.product ?? ''}`.trim()).join(', ')} · collected by scanning its label (no OTP); it goes to repair when it reaches the office.
                </span>
              </span>
            </label>
          </div>
        )}
        {noOtp && !standbyTrip ? (
          repairPickup ? null : (
            <p className="rounded-lg bg-sky-50 p-3 text-xs text-sky-800">
              {direction === 'pickup'
                ? 'No OTP for a repair vendor. Collect by scanning the label, or tick "Mark collected" once it is picked up.'
                : 'No OTP for a repair vendor. After handing it over (in-house) or confirming on the phone (other channels), tick "Mark delivered".'}
            </p>
          )
        ) : direction === 'pickup' && !inHouse && !standbyTrip ? (
          <p className="rounded-lg bg-sky-50 p-3 text-xs text-sky-800">
            No OTP and no message to the customer. When the parcel reaches the office, scan each machine on the Scan page and tap
            &ldquo;Received at office&rdquo;.
          </p>
        ) : (
          <div className="space-y-1">
          {direction === 'pickup' && (
            <p className="text-xs text-slate-500">
              {standbyTrip
                ? 'OTP numbers for the standby delivery.'
                : 'Pickup is done by scanning the label. These numbers are used only if a label is damaged and an OTP is needed.'}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label mb-1.5 block">OTP phone 1</label>
              <input
                value={phone1}
                onChange={(e) => setPhone1(phoneDigits(e.target.value))}
                inputMode="numeric"
                placeholder="OT contact"
                className={`input ${errors.otp_phone_1 ? 'input-error' : ''}`}
              />
              <FieldError error={errors.otp_phone_1} />
            </div>
            <div>
              <label className="label mb-1.5 block">OTP phone 2</label>
              <input
                value={phone2}
                onChange={(e) => setPhone2(phoneDigits(e.target.value))}
                inputMode="numeric"
                placeholder="Doctor"
                className={`input ${errors.otp_phone_2 ? 'input-error' : ''}`}
              />
              <FieldError error={errors.otp_phone_2} />
            </div>
          </div>
          </div>
        )}

        <div>
          <label className="label mb-1.5 block">
            Proof photos {inHouse ? '(optional)' : '(required: booking screenshot / receipt)'}
          </label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) => {
              pickFiles(e.target.files)
              e.target.value = ''
            }}
            className="block text-sm file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-sm"
          />
          {proofs.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              {proofs.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center justify-between">
                  <span className="truncate">{f.name}</span>
                  <button type="button" onClick={() => setProofs((p) => p.filter((_, j) => j !== i))} className="link-danger">Remove</button>
                </li>
              ))}
            </ul>
          )}
          <FieldError error={errors.proofs} />
        </div>

        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Cancel</button>
          <button type="submit" disabled={isLoading} className="btn btn-primary">
            {isLoading ? 'Saving...' : direction === 'deliver' ? 'Send out' : 'Schedule pickup'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
