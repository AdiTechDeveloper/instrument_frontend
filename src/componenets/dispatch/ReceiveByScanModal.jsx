import { useRef, useState } from 'react'
import { Camera, CameraOff, ScanLine } from 'lucide-react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import CameraScanner from '../inventory/CameraScanner'
import UnitStatusBadge from '../inventory/UnitStatusBadge'
import { COLLECTABLE_FROM, receivableRows } from '../../lib/dispatch'
import { useScanActionMutation } from '../../../features/dispatch/dispatchApi'

// The customer brought / sent the machine to the office: scan the label = "Received at office" (collect + receive together).
// Then the return check right here: back to stock or repair. For demo, emergency and standby.

const norm = (s) => (s ?? '').trim().toUpperCase()

export default function ReceiveByScanModal({ movement, onClose }) {
  const inputRef = useRef(null)
  const [code, setCode] = useState('')
  const [camera, setCamera] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [scanAction, { isLoading }] = useScanActionMutation()

  const out = COLLECTABLE_FROM[movement.type.value] ?? []
  const rows = receivableRows(movement)
  const what = movement.type.label.toLowerCase()

  const run = async (unit, action, to) => {
    if (action === 'check' && to === 'under_repair' && !note.trim()) {
      setError('Write what is wrong in the note first.')
      return
    }
    setError('')
    try {
      const res = await scanAction({ unitId: unit.id, action, to, note: note.trim() || undefined }).unwrap()
      toast.success(res.message)
      if (action === 'check') setNote('')
    } catch (err) {
      const errors = err?.data?.errors
      setError(errors ? Object.values(errors)[0][0] : (err?.data?.message ?? 'Could not save.'))
    }
  }

  const onScan = (text) => {
    const q = norm(text)
    setCode('')
    if (!q) return
    const row = rows.find((i) => norm(i.unit.serial_no) === q || norm(i.unit.mfr_serial_no) === q)
    if (!row) {
      setError(`"${text.trim()}" is not a machine of this ${what} that is still out.`)
      return
    }
    const status = row.unit.status.value
    if (out.includes(status)) run(row.unit, 'receive')
    else if (status === 'pickup_in_transit') run(row.unit, 'returned')
    else setError(`${row.unit.serial_no} is already received. Do its check below.`)
    inputRef.current?.focus()
  }

  return (
    <Modal title="Customer brought it back: scan" onClose={onClose} locked={isLoading}>
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          The customer sent or brought the machine to the office? Scan its label (or type our serial / the maker&apos;s serial). It is
          marked <b>received at office</b> at once, with no pickup or OTP. Then check it: back to stock, or needs repair.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            onScan(code)
          }}
          className="flex gap-2"
        >
          <input
            ref={inputRef}
            value={code}
            onChange={(e) => (setCode(e.target.value), setError(''))}
            autoFocus
            maxLength={100}
            placeholder="Scan with USB scanner or type serial"
            className="input font-mono"
          />
          <button type="submit" disabled={isLoading || !code.trim()} className="btn btn-primary">
            <ScanLine size={16} /> Receive
          </button>
        </form>
        <button type="button" onClick={() => setCamera((v) => !v)} className="btn btn-secondary w-full">
          {camera ? <><CameraOff size={16} /> Stop camera</> : <><Camera size={16} /> Scan with camera</>}
        </button>
        {camera && <CameraScanner onScan={onScan} onClose={() => setCamera(false)} />}

        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <div className="overflow-hidden rounded-lg border">
          {rows.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">Every machine of this {what} is back and checked.</p>
          ) : (
            <ul className="divide-y">
              {rows.map((i) => {
                const status = i.unit.status.value
                return (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <div className="font-mono text-sm font-medium">{i.unit.serial_no}</div>
                      <div className="text-xs text-slate-500">{i.product}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <UnitStatusBadge status={i.unit.status} />
                      {out.includes(status) && (
                        <button type="button" disabled={isLoading} onClick={() => run(i.unit, 'receive')} className="btn btn-secondary btn-sm"
                          title="Label damaged or missing: receive it without scanning">
                          Receive without scan
                        </button>
                      )}
                      {status === 'pickup_in_transit' && (
                        <button type="button" disabled={isLoading} onClick={() => run(i.unit, 'returned')} className="btn btn-secondary btn-sm">
                          Mark returned
                        </button>
                      )}
                      {status === 'returned' && (
                        <>
                          {i.unit.ownership === 'own' && (
                            <button type="button" disabled={isLoading} onClick={() => run(i.unit, 'check', 'in_stock')} className="btn btn-primary btn-sm">
                              Check OK: back to stock
                            </button>
                          )}
                          <button type="button" disabled={isLoading} onClick={() => run(i.unit, 'check', 'under_repair')} className="btn btn-secondary btn-sm">
                            Needs repair
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {rows.some((i) => i.unit.status.value === 'returned') && (
          <textarea
            rows={2}
            maxLength={2000}
            value={note}
            onChange={(e) => (setNote(e.target.value), setError(''))}
            placeholder="Return check note (required for Needs repair: what is wrong?)"
            className="input"
          />
        )}

        <p className="text-xs text-slate-500">
          Accessories that came with it are counted back in the box below (Count accessories back).
        </p>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Done</button>
        </div>
      </div>
    </Modal>
  )
}
