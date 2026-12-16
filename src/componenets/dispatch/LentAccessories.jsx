import { useState } from 'react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import { useCountAccessoriesMutation } from '../../../features/dispatch/dispatchApi'

const OUTCOME = { returned: 'Back', missing: 'Missing', sold: 'Sold', transferred: 'Transferred', cancelled: 'Cancelled' }
const num = (v) => v.replace(/\D/g, '').slice(0, 4)

/**
 * Our stock accessories that went with a demo / standby / emergency (no serial, by qty).
 * After the unit is back the office counts them: how many came back (back to stock) and how many are missing.
 * The movement stays open until everything is counted.
 */
export default function LentAccessories({ movement: m }) {
  const lines = m.items.filter((i) => !i.unit)
  const [open, setOpen] = useState(false)
  if (lines.length === 0 || !['demo', 'standby', 'emergency'].includes(m.type.value)) return null

  return (
    <div className="space-y-2 rounded-lg border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">Accessories lent</h3>
        {m.can.count_accessories && (
          <button onClick={() => setOpen(true)} className="btn btn-secondary btn-sm">Count accessories back</button>
        )}
      </div>
      <ul className="space-y-1">
        {lines.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-2">
            <span>{l.product}</span>
            <span className="text-slate-500">x{l.qty}</span>
            {l.pending_qty > 0 && <span className="badge bg-amber-50 text-amber-700">{l.pending_qty} to count</span>}
            {l.returned_qty > 0 && <span className="text-xs text-slate-500">{l.returned_qty} back / sold</span>}
            {l.missing_qty > 0 && <span className="badge bg-red-50 text-red-700">{l.missing_qty} missing</span>}
            {l.returned_at && l.outcome && <span className="badge badge-gray">{OUTCOME[l.outcome] ?? l.outcome}</span>}
          </li>
        ))}
      </ul>
      {open && <CountModal movement={m} lines={lines.filter((l) => l.pending_qty > 0)} onClose={() => setOpen(false)} />}
    </div>
  )
}

function CountModal({ movement, lines, onClose }) {
  const [rows, setRows] = useState(() => lines.map((l) => ({ item_id: l.id, product: l.product, pending: l.pending_qty, received: String(l.pending_qty), missing: '0' })))
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [count, { isLoading }] = useCountAccessoriesMutation()
  const patch = (i, p) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)))

  const submit = async (e) => {
    e.preventDefault()
    const chosen = rows.filter((r) => Number(r.received || 0) + Number(r.missing || 0) > 0)
    const bad = rows.find((r) => Number(r.received || 0) + Number(r.missing || 0) > r.pending)
    if (bad) return setError(`${bad.product}: at most ${bad.pending} can be counted.`)
    if (chosen.length === 0) return setError('Enter how many came back or are missing.')
    if (chosen.some((r) => Number(r.missing) > 0) && !note.trim()) return setError('Write what happened to the missing ones.')
    try {
      await count({
        id: movement.id,
        note: note.trim() || null,
        lines: chosen.map((r) => ({ item_id: r.item_id, received: Number(r.received || 0), missing: Number(r.missing || 0) })),
      }).unwrap()
      toast.success('Accessories counted.')
      onClose()
    } catch (err) {
      const errors = err?.data?.errors
      setError(errors ? Object.values(errors)[0][0] : 'Could not save.')
    }
  }

  return (
    <Modal title="Count accessories back" onClose={onClose} locked={isLoading} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">Received ones go back to stock. Missing ones are written off (note the reason).</p>
        {rows.map((r, i) => (
          <div key={r.item_id} className="grid grid-cols-3 items-end gap-2">
            <div className="text-sm">
              {r.product}
              <div className="text-xs text-slate-500">{r.pending} out</div>
            </div>
            <div>
              <label className="label mb-1 block">Received</label>
              <input value={r.received} inputMode="numeric" onChange={(e) => (patch(i, { received: num(e.target.value) }), setError(''))} className="input" />
            </div>
            <div>
              <label className="label mb-1 block">Missing</label>
              <input value={r.missing} inputMode="numeric" onChange={(e) => (patch(i, { missing: num(e.target.value) }), setError(''))} className="input" />
            </div>
          </div>
        ))}
        <div>
          <label className="label mb-1.5 block">Note (needed if something is missing)</label>
          <input value={note} maxLength={500} onChange={(e) => (setNote(e.target.value), setError(''))} className="input" />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  )
}
