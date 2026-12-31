import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Camera, CameraOff, ScanLine, Undo } from 'lucide-react'
import toast from 'react-hot-toast'

import { useLazyScanLookupQuery, useReverseUnitMutation, useScanActionMutation } from '../../features/dispatch/dispatchApi'
import { useLazyLookupPackQuery } from '../../features/inventory/inventoryApi'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import WarrantyInfo from '../componenets/inventory/WarrantyInfo'
import { holderText } from '../lib/holder'
import { formatDate } from '../lib/download'
import usePermission from '../hooks/usePermission'
import useQrCamera from '../hooks/useQrCamera'

const READER_ID = 'qr-reader'

// An accessory pack's code (its own QR label), e.g. OCUL-P-000012; anything else is a machine serial.
const isPackCode = (text) => /-P-\d+$/i.test(text.trim())

/** What a scanned accessory pack is and where it is. */
function PackCard({ pack }) {
  return (
    <div className="card space-y-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono text-lg font-semibold">{pack.code}</div>
          <div className="text-sm text-slate-600">
            {pack.product?.name}
            {pack.product?.pack_size ? ` · Pack of ${pack.product.pack_size}` : ''}
          </div>
        </div>
        <span className="badge badge-gray">{pack.status_label}</span>
      </div>
      <Row label="Accessory pack">{pack.product?.model_number}</Row>
      {pack.movement ? (
        <Row label={pack.status === 'sold' ? 'Sold on' : pack.status === 'missing' ? 'Lost on' : 'Out on'}>
          <Link to={`/movements/${pack.movement.id}`} className="link-action">
            {pack.movement.label} #{pack.movement.id}{pack.movement.hospital ? ` · ${pack.movement.hospital}` : ''}
          </Link>
        </Row>
      ) : (
        pack.status === 'in_stock' && <Row label="Where">In our stock (office)</Row>
      )}
      {pack.purchase && <Row label="Purchase">{pack.purchase.invoice_no}</Row>}
    </div>
  )
}

function Row({ label, children }) {
  if (!children) return null
  return (
    <div className="flex gap-2 text-sm">
      <span className="w-32 shrink-0 text-slate-500">{label}</span>
      <span>{children}</span>
    </div>
  )
}

// Box saying where this unit is and why, by its status
function ContextBox({ data }) {
  const { unit, movement: m, sale, pending_pickup: pickup } = data
  const { can } = usePermission()

  return (
    <div className="space-y-1.5 rounded-lg bg-slate-50 p-4">
      {m && (
        <>
          <Row label="On">
            {/* Staff cannot open the movement page, so show them only the name */}
            {can('dispatches.view') ? (
              <Link to={`/movements/${m.id}`} className="link-action">{m.type.label} #{m.id}</Link>
            ) : (
              <span>{m.type.label} #{m.id}</span>
            )}
            {m.is_overdue && <span className="badge ml-2 bg-red-50 text-red-700">Overdue</span>}
          </Row>
          <Row label={m.vendor ? 'Vendor' : 'Hospital'}>{m.vendor ?? (m.hospital && `${m.hospital.name}${m.hospital.city ? `, ${m.hospital.city}` : ''}`)}</Row>
          <Row label="Doctor">{m.doctor && `${m.doctor.name}${m.doctor.phone ? ` (${m.doctor.phone})` : ''}`}</Row>
          <Row label="Since">{formatDate(m.start_date)}</Row>
          <Row label="Expected back">{m.expected_return_date && formatDate(m.expected_return_date)}</Row>
          <Row label="Problem">{m.problem}</Row>
          <Row label="Condition">{m.condition_notes}</Row>
          {m.standby_needed && <Row label="Standby">Needed</Row>}
        </>
      )}
      {sale && (
        <Row label={sale.type === 'Sale' ? 'Sold to' : 'Delivered to'}>
          {sale.hospital} on {formatDate(sale.date)}
        </Row>
      )}
      {pickup && <Row label="Pickup booked">{pickup.channel}{pickup.assigned_to ? ` · ${pickup.assigned_to}` : ''}</Row>}
      {!m && !sale && <Row label="With">{holderText(unit.holder)}</Row>}
    </div>
  )
}

export default function ScanPage() {
  const { can } = usePermission()
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [pack, setPack] = useState(null)
  const [lookupPack, packState] = useLazyLookupPackQuery()
  const [note, setNote] = useState('')
  const [reverseReason, setReverseReason] = useState(null) // null = closed

  const [lookup, { isFetching }] = useLazyScanLookupQuery()
  const [scanAction, actionState] = useScanActionMutation()
  const [reverseUnit, reverseState] = useReverseUnitMutation()

  const search = async (text) => {
    const q = (text ?? query).trim()
    if (!q) return
    setNote('')
    setReverseReason(null)
    if (isPackCode(q)) {
      setResult(null)
      try {
        setPack((await lookupPack(q).unwrap()).data)
        setQuery('')
      } catch (err) {
        setPack(null)
        toast.error(err?.status === 404 ? `No pack with code "${q}".` : 'Could not look up the pack.')
      }
      inputRef.current?.focus()
      return
    }
    setPack(null)
    try {
      const res = await lookup(q).unwrap()
      setResult(res.data)
      setQuery('')
    } catch {
      setResult(null) // the interceptor toasts the 404
    }
    inputRef.current?.focus()
  }

  const camera = useQrCamera(READER_ID, (text) => search(text))

  // Coming from the topbar search (/scan?q=SERIAL): look it up straight away
  const [searchParams] = useSearchParams()
  const urlQ = searchParams.get('q')
  useEffect(() => {
    if (!urlQ) return
    if (isPackCode(urlQ)) {
      lookupPack(urlQ)
        .unwrap()
        .then((res) => setPack(res.data))
        .catch(() => toast.error(`No pack with code "${urlQ}".`))
      return
    }
    lookup(urlQ)
      .unwrap()
      .then((res) => setResult(res.data))
      .catch(() => {}) // the interceptor toasts the 404
  }, [urlQ, lookup, lookupPack])

  const doAction = async (action) => {
    if (action.key === 'check' && action.to === 'under_repair' && !note.trim()) {
      return toast.error('Describe the problem in the note.')
    }
    try {
      const res = await scanAction({ unitId: result.unit.id, action: action.key, to: action.to, note: note.trim() || undefined }).unwrap()
      toast.success(res.message)
      setResult(res.data)
      setNote('')
    } catch (err) {
      const errors = err?.data?.errors
      if (errors) toast.error(Object.values(errors)[0][0])
    }
  }

  const doReverse = async () => {
    if ((reverseReason ?? '').trim().length < 5) return toast.error('Write the reason (at least 5 characters).')
    try {
      await reverseUnit({ unitId: result.unit.id, reason: reverseReason.trim() }).unwrap()
      toast.success('Last change reversed.')
      setReverseReason(null)
      const res = await lookup(result.unit.serial_no).unwrap()
      setResult(res.data)
    } catch (err) {
      const errors = err?.data?.errors
      if (errors) toast.error(Object.values(errors)[0][0])
    }
  }

  const u = result?.unit
  const needsNote = result?.actions?.some((a) => a.key === 'check')
  // Office: the customer / courier brought the machine to the office = "Received at office" (collect + receive together)
  const canReceive = result?.actions?.some((a) => a.key === 'receive')

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="page-title">Scan</h1>

      <div className="card space-y-3 p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            search()
          }}
          className="flex gap-2"
        >
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            maxLength={100}
            placeholder="Scan, or type our serial / the serial on the machine's plate"
            className="input font-mono"
          />
          <button type="submit" disabled={isFetching || packState.isFetching || !query.trim()} className="btn btn-primary">
            <ScanLine size={16} /> {isFetching || packState.isFetching ? '...' : 'Find'}
          </button>
        </form>
        <p className="text-xs text-slate-500">
          Label torn? Type our serial (printed under the QR) or the manufacturer serial from the machine&rsquo;s own plate.
          An accessory pack&rsquo;s label shows its code (e.g. OCUL-P-000012).
        </p>

        <button onClick={camera.on ? camera.stop : camera.start} className="btn btn-secondary w-full">
          {camera.on ? <><CameraOff size={16} /> Stop camera</> : <><Camera size={16} /> Scan with camera</>}
        </button>
        {camera.on && <div id={READER_ID} className="overflow-hidden rounded-lg" />}
      </div>

      {pack && <PackCard pack={pack} />}

      {u && (
        <div className="card space-y-4 p-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {can('units.view') ? (
                <Link to={`/units/${u.id}`} className="font-mono text-lg font-semibold text-brand-700 hover:underline">{u.serial_no}</Link>
              ) : (
                <span className="font-mono text-lg font-semibold">{u.serial_no}</span>
              )}
              <UnitStatusBadge status={u.status} />
              <span className={`badge ${u.ownership === 'own' ? 'badge-blue' : 'badge-purple'}`}>
                {u.ownership === 'own' ? 'Our stock' : `Customer${u.owner_hospital ? `: ${u.owner_hospital.name}` : ''}`}
              </span>
            </div>
            <div className="text-sm text-slate-600">{u.product} · {u.model_number} · {u.manufacturer}</div>
            <div className="font-mono text-xs text-slate-500">Mfr: {u.mfr_serial_no}</div>
          </div>

          <ContextBox data={result} />
          {(u.status.value === 'sold' || u.status.value === 'repaired_delivered' || u.warranty) && <WarrantyInfo warranty={u.warranty} />}

          {result.actions.length > 0 ? (
            <div className="space-y-3 border-t pt-4">
              <textarea
                rows={2}
                maxLength={needsNote ? 2000 : 500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={needsNote ? 'Return check note (required for repair: what is wrong?)' : 'Note (optional)'}
                className="input"
              />
              {canReceive && (
                <p className="text-xs text-slate-500">
                  Machine is here at the office (the customer sent it, or the courier delivered our pickup)? Tap <b>Received at office</b>: our
                  demo / standby / emergency machine goes back in stock at once (a faulty one is sent to a vendor from stock). Use{' '}
                  <b>Collected (on the way)</b> only if it was picked up and has not reached the office yet.
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                {result.actions.map((a) => (
                  <button
                    key={a.key + (a.to ?? '')}
                    onClick={() => doAction(a)}
                    disabled={actionState.isLoading}
                    className={`btn ${a.to === 'under_repair' || (a.key === 'collect' && canReceive) ? 'btn-secondary' : 'btn-primary'} py-3`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="border-t pt-4 text-sm text-slate-500">
              {u.status.value === 'pickup_in_transit'
                ? 'Collected. The office marks it received when it reaches the office.'
                : ['sold', 'repaired_delivered'].includes(u.status.value)
                  ? <>
                      With the customer. Nothing to do on scan. To take it in for repair, create a Repair-in job for it first
                      {can('repairs.create') && <> (<Link to="/repairs/new" className="link-action">New Repair-in</Link>)</>}; then scan the
                      label to collect it.
                    </>
                  : `No scan action for a unit that is “${u.status.label}”.`}
            </p>
          )}

          {result.can_reverse && (
            <div className="border-t pt-3">
              {reverseReason === null ? (
                <button onClick={() => setReverseReason('')} className="btn btn-secondary btn-sm text-red-600">
                  <Undo size={14} /> Undo last status change
                </button>
              ) : (
                <div className="space-y-2">
                  <input
                    value={reverseReason}
                    onChange={(e) => setReverseReason(e.target.value)}
                    maxLength={500}
                    placeholder="Why? (e.g. scanned the wrong unit)"
                    className="input"
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button onClick={doReverse} disabled={reverseState.isLoading} className="btn btn-danger btn-sm">
                      {reverseState.isLoading ? 'Reversing...' : 'Reverse'}
                    </button>
                    <button onClick={() => setReverseReason(null)} className="btn btn-secondary btn-sm">Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
