import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Camera, CheckCircle2, ChevronLeft, ChevronRight, Circle, MapPin, Phone, Truck, Undo2 } from 'lucide-react'
import toast from 'react-hot-toast'

import CameraScanner from '../componenets/inventory/CameraScanner'
import DispatchCard from '../componenets/dispatch/DispatchCard'
import { phoneDigits } from '../lib/inputFilters'
import { formatDateTime } from '../lib/download'
import { jobUnits, pickupChoices } from '../lib/dispatch'
import {
  useChangePickupUnitsMutation,
  useCollectDispatchMutation,
  useGenerateOtpMutation,
  useGetMyJobsQuery,
  useMarkDeliveredDispatchMutation,
  useUploadProofsMutation,
  useVerifyOtpMutation,
} from '../../features/dispatch/dispatchApi'

const errorOf = (err) => {
  const errors = err?.data?.errors
  return errors ? Object.values(errors)[0]?.[0] : err?.data?.message
}
const same = (a, b) => Boolean(a) && Boolean(b) && a.trim().toLowerCase() === b.trim().toLowerCase()
const isActive = (j) => j.status === 'pending' || j.status === 'in_transit'
const BIG = 'btn btn-primary h-14 w-full text-base'
const DONE = 'btn h-14 w-full bg-emerald-600 text-base text-white hover:bg-emerald-700'

function SmallLink({ onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="text-sm font-medium text-brand-700 underline">
      {children}
    </button>
  )
}

/** OTP: one big button to send it, then one box + one big button. */
function OtpFlow({ d, confirmText }) {
  const hasNumbers = Boolean(d.otp_phone_1 || d.otp_phone_2)
  const [other, setOther] = useState(!hasNumbers)
  const [phone, setPhone] = useState('')
  // Whose number it is: proof of whom the OTP went to
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [generateOtp, otpState] = useGenerateOtpMutation()
  const [verifyOtp, verifyState] = useVerifyOtpMutation()
  const active = d.otp?.active

  const send = async () => {
    if (other && !/^[6-9]\d{9}$/.test(phone)) return toast.error('Enter a 10-digit mobile number.')
    if (other && !name.trim()) return toast.error('Enter the name of the person of this number.')
    try {
      await generateOtp({ id: d.id, phone: other ? phone : undefined, name: other ? name.trim() : undefined }).unwrap()
      toast.success('OTP sent.')
    } catch (err) {
      toast.error(errorOf(err) ?? 'Could not send the OTP.')
    }
  }
  const verify = async (e) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return toast.error('Enter the 6-digit OTP.')
    try {
      await verifyOtp({ id: d.id, code }).unwrap()
      toast.success('Done.')
    } catch (err) {
      toast.error(errorOf(err) ?? 'Wrong OTP.')
    }
  }

  if (active) {
    return (
      <form onSubmit={verify} className="space-y-3">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="Enter OTP"
          aria-label="OTP"
          className="input h-14 text-center font-mono text-2xl tracking-[0.4em]"
        />
        <button type="submit" disabled={verifyState.isLoading} className={BIG}>
          {verifyState.isLoading ? 'Checking...' : confirmText}
        </button>
        <div className="text-center">
          <SmallLink onClick={send}>{otpState.isLoading ? 'Sending...' : 'Send OTP again'}</SmallLink>
        </div>
      </form>
    )
  }

  return (
    <div className="space-y-3">
      {other && (
        <>
          <input value={phone} onChange={(e) => setPhone(phoneDigits(e.target.value))} inputMode="numeric" placeholder="Customer mobile number" aria-label="Mobile for the OTP" className="input h-12 text-lg" />
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Name of the person (needed)" aria-label="Name of the person" className="input h-12 text-lg" />
        </>
      )}
      <button type="button" onClick={send} disabled={otpState.isLoading} className={BIG}>
        {otpState.isLoading ? 'Sending...' : 'Send OTP to customer'}
      </button>
      {hasNumbers && (
        <div className="text-center">
          <SmallLink onClick={() => setOther((v) => !v)}>{other ? 'Use the saved number' : 'Other number'}</SmallLink>
        </div>
      )}
    </div>
  )
}

function MachineList({ units, pickup, plates }) {
  return (
    <ul className="divide-y rounded-xl border bg-white">
      {units.map((u) => {
        const got = u.status.value === 'pickup_in_transit'
        return (
          <li key={u.id} className="flex items-center gap-3 px-4 py-3">
            {pickup && (got ? <CheckCircle2 size={24} className="shrink-0 text-emerald-600" /> : <Circle size={24} className="shrink-0 text-slate-300" />)}
            <span className="min-w-0">
              <span className="block font-medium">{u.product ?? 'Machine'}</span>
              <span className="block font-mono text-sm text-slate-500">{u.serial_no}</span>
              {plates && u.mfr_serial_no && <span className="block text-sm text-slate-500">Plate: {u.mfr_serial_no}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function Pickup({ d }) {
  const [camera, setCamera] = useState(false)
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')
  const [picked, setPicked] = useState(() => new Set())
  const [changeUnits, changeState] = useChangePickupUnitsMutation()
  const [collectDispatch, collectState] = useCollectDispatchMutation()

  // Every machine of this job still at the hospital (and the ones already scanned): tick what you take.
  const machines = pickupChoices(d)
  const scanned = (u) => u.status.value === 'pickup_in_transit'
  const isOn = (u) => scanned(u) || picked.has(u.id)
  const count = machines.filter(isOn).length
  const toIdentify = d.movement?.to_identify ?? []
  const canTick = d.can.change_units

  const toggle = (u) => {
    if (scanned(u)) return
    setPicked((s) => {
      const next = new Set(s)
      if (next.has(u.id)) next.delete(u.id)
      else next.add(u.id)
      return next
    })
  }
  // A scan (or a typed serial) ticks the machine
  const tick = (raw) => {
    const q = (raw ?? text).trim()
    if (!q) return
    const unit = machines.find((u) => same(u.serial_no, q) || same(u.mfr_serial_no, q))
    if (!unit) return toast.error('This machine is not on this job.')
    setPicked((s) => new Set(s).add(unit.id))
    toast.success(`${unit.product ?? unit.serial_no} ticked.`)
    setText('')
  }
  const done = async () => {
    try {
      await changeUnits({ id: d.id, unit_ids: machines.filter(isOn).map((u) => u.id), collect: true }).unwrap()
      toast.success('Pickup done.')
    } catch (err) {
      toast.error(errorOf(err) ?? 'Could not save.')
    }
  }
  const collectAll = async () => {
    try {
      await collectDispatch(d.id).unwrap()
      toast.success('Pickup done.')
    } catch (err) {
      toast.error(errorOf(err) ?? 'Could not save.')
    }
  }

  if (!canTick) {
    // Vendor pickup and the like: just confirm it is in hand.
    return (
      <div className="space-y-4">
        <p className="text-lg">Pick up the machines below.</p>
        <MachineList units={jobUnits(d)} />
        {d.can.mark_collected && (
          <button type="button" onClick={collectAll} disabled={collectState.isLoading} className={DONE}>
            {collectState.isLoading ? 'Saving...' : 'Everything is in hand'}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <p className="text-lg">Tick the machines you take.</p>

      <ul className="divide-y overflow-hidden rounded-xl border bg-white">
        {machines.map((u) => {
          const on = isOn(u)
          return (
            <li key={u.id}>
              <label className={`flex min-h-16 cursor-pointer items-center gap-4 px-4 py-3 ${on ? 'bg-emerald-50' : 'active:bg-slate-50'}`}>
                <input type="checkbox" checked={on} disabled={scanned(u)} onChange={() => toggle(u)} className="h-7 w-7 shrink-0 accent-emerald-600" />
                <span className="min-w-0">
                  <span className="block text-base font-medium">{u.product ?? 'Machine'}</span>
                  <span className="block font-mono text-sm text-slate-500">{u.serial_no}</span>
                  {typing && u.mfr_serial_no && <span className="block text-sm text-slate-500">Plate: {u.mfr_serial_no}</span>}
                </span>
                {scanned(u) && <span className="ml-auto shrink-0 text-sm font-medium text-emerald-700">Already taken</span>}
              </label>
            </li>
          )
        })}
        {toIdentify.map((i) => (
          <li key={`n${i.id}`} className="px-4 py-3">
            <span className="block text-base font-medium">{i.product ?? 'Machine'}</span>
            <span className="block text-sm text-slate-500">{i.description ?? 'No label yet'} · comes with this pickup</span>
          </li>
        ))}
      </ul>

      <button type="button" onClick={done} disabled={changeState.isLoading || (count === 0 && toIdentify.length === 0)} className={DONE}>
        {changeState.isLoading ? 'Saving...' : count === 0 && toIdentify.length === 0 ? 'Tick at least one machine' : `Pick up ${count + toIdentify.length} machine${count + toIdentify.length === 1 ? '' : 's'}`}
      </button>

      {d.can.scan_collect && (
        <div className="space-y-3 border-t pt-4">
          <button type="button" onClick={() => setCamera((v) => !v)} className="btn btn-secondary h-12 w-full">
            <Camera size={20} /> {camera ? 'Stop camera' : 'Or scan the QR'}
          </button>
          {camera && <CameraScanner onScan={(t) => tick(t)} onClose={() => setCamera(false)} />}
          {typing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                tick()
              }}
              className="flex gap-2"
            >
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={100} autoFocus placeholder="Serial on label or plate" aria-label="Serial" className="input h-12 font-mono" />
              <button type="submit" disabled={!text.trim()} className="btn btn-secondary h-12 px-5">Tick</button>
            </form>
          ) : (
            <div className="text-center">
              <SmallLink onClick={() => setTyping(true)}>Not sure which one? Type the serial</SmallLink>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Deliver({ d }) {
  const [sure, setSure] = useState(false)
  const [markDelivered, deliveredState] = useMarkDeliveredDispatchMutation()
  const [uploadProofs, uploadState] = useUploadProofsMutation()

  const handedOver = async () => {
    try {
      await markDelivered(d.id).unwrap()
      toast.success('Done.')
    } catch (err) {
      toast.error(errorOf(err) ?? 'Could not save.')
    }
  }
  const upload = async (files) => {
    if (!files?.length) return
    const fd = new FormData()
    Array.from(files).forEach((f) => fd.append('proofs[]', f))
    try {
      await uploadProofs({ id: d.id, formData: fd }).unwrap()
      toast.success('Photo added.')
    } catch (err) {
      toast.error(errorOf(err) ?? 'Could not upload.')
    }
  }

  return (
    <div className="space-y-4">
      <MachineList units={jobUnits(d)} />
      {d.can.otp && (
        <>
          <p className="text-lg">Hand over the machines, then ask the customer for the OTP.</p>
          <OtpFlow d={d} confirmText="Confirm delivery" />
        </>
      )}
      {d.can.mark_delivered && (
        <>
          <p className="text-lg">{d.channel.value === 'in_house' ? 'Hand over the machine at the vendor.' : 'Call the vendor to confirm they got it.'}</p>
          {sure ? (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setSure(false)} className="btn btn-secondary h-14">Back</button>
              <button type="button" onClick={handedOver} disabled={deliveredState.isLoading} className="btn btn-primary h-14">
                {deliveredState.isLoading ? 'Saving...' : 'Yes, done'}
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setSure(true)} className={BIG}>Handed over</button>
          )}
        </>
      )}
      {d.can.proofs && (
        <div className="text-center">
          <label className="cursor-pointer text-sm font-medium text-brand-700 underline">
            {uploadState.isLoading ? 'Uploading...' : 'Add photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              multiple
              className="hidden"
              disabled={uploadState.isLoading}
              onChange={(e) => {
                upload(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      )}
    </div>
  )
}

// One job on its own screen (staff, phone): what to do, one big button. Opened from My jobs.
export default function MyJobPage() {
  const { id } = useParams()
  const { data, isLoading, isError, refetch } = useGetMyJobsQuery(undefined, { refetchOnFocus: true })
  const [more, setMore] = useState(false)
  const jobs = data?.data ?? []
  const d = jobs.find((j) => String(j.id) === id)

  const back = (
    <Link to="/my-jobs" className="inline-flex items-center gap-1 text-slate-600">
      <ChevronLeft size={20} /> My jobs
    </Link>
  )
  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !d) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        {back}
        <div className="card p-6 text-center text-slate-600">
          {isError ? 'Could not load the job.' : 'This job is not in your list any more.'}
          {isError && <button onClick={refetch} className="mt-3 btn btn-secondary btn-sm">Retry</button>}
        </div>
      </div>
    )
  }

  const pickup = d.direction === 'pickup'
  const m = d.movement
  const h = m?.hospital
  const placeName = h?.name ?? m?.vendor ?? ''
  const next = jobs.find((j) => j.id !== d.id && isActive(j) && (j.movement?.hospital?.name ?? j.movement?.vendor) === placeName)
  const calls = [
    m?.doctor?.phone && ['Doctor', m.doctor.phone],
    h?.ot_contact_phone && ['OT', h.ot_contact_phone],
    h?.phone && ['Hospital', h.phone],
  ].filter(Boolean)

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-10">
      {back}

      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <span className={`flex h-12 w-12 items-center justify-center rounded-full ${pickup ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
            {pickup ? <Undo2 size={24} /> : <Truck size={24} />}
          </span>
          <div>
            <h1 className="text-2xl font-bold">{pickup ? 'Pick up' : 'Deliver'}</h1>
            <p className="text-slate-600">{placeName}</p>
          </div>
        </div>
        {isActive(d) && (h?.address || calls.length > 0) && (
          <div className="flex flex-wrap gap-2">
            {h?.address && (
              <a href={`https://maps.google.com/?q=${encodeURIComponent(`${h.name} ${h.address}`)}`} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                <MapPin size={14} /> Map
              </a>
            )}
            {calls.map(([who, phone]) => (
              <a key={who} href={`tel:${phone}`} className="btn btn-secondary btn-sm">
                <Phone size={14} /> {who}
              </a>
            ))}
          </div>
        )}
      </div>

      {isActive(d) && d.can.act ? (
        pickup ? <Pickup d={d} /> : <Deliver d={d} />
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl bg-emerald-50 p-5 text-center">
            <CheckCircle2 size={40} className="mx-auto text-emerald-600" />
            <p className="mt-2 text-xl font-semibold text-emerald-800">{d.status === 'delivered' ? 'Done' : d.status}</p>
            {d.delivered_at && <p className="text-sm text-emerald-700">{formatDateTime(d.delivered_at)}</p>}
          </div>
          <MachineList units={jobUnits(d)} pickup={pickup} />
          {next ? (
            <Link to={`/my-jobs/${next.id}`} className={BIG}>
              Next: {next.direction === 'pickup' ? 'Pick up' : 'Deliver'} here <ChevronRight size={20} />
            </Link>
          ) : (
            <Link to="/my-jobs" className="btn btn-secondary h-14 w-full text-base">Back to my jobs</Link>
          )}
        </div>
      )}

      <div className="border-t pt-3 text-center">
        <button type="button" onClick={() => setMore((v) => !v)} className="text-sm text-slate-400">
          {more ? 'Hide more options' : 'More options'}
        </button>
        {more && (
          <div className="mt-3 text-left">
            <DispatchCard dispatch={d} />
          </div>
        )}
      </div>
    </div>
  )
}
