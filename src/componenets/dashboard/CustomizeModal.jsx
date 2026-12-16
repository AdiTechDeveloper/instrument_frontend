import { useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'

import Modal from '../ui/Modal'
import { WIDGETS, defaultLayout } from '../../lib/dashboard'

/**
 * Customize the dashboard: which boxes show (tick) and in what order (up / down).
 * available = the boxes this user can see (by permission); the rest are not listed.
 */
export default function CustomizeModal({ layout, available, onSave, onClose }) {
  const [order, setOrder] = useState(layout.order)
  const [hidden, setHidden] = useState(layout.hidden)
  const names = Object.fromEntries(WIDGETS.map((w) => [w.id, w.label]))
  const rows = order.filter((id) => available.includes(id))

  const move = (id, dir) => {
    const i = rows.indexOf(id)
    const other = rows[i + dir]
    if (!other) return
    // Swap the two in the full order (hidden / unavailable boxes keep their place)
    setOrder((o) => o.map((x) => (x === id ? other : x === other ? id : x)))
  }
  const toggle = (id) => setHidden((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]))

  return (
    <Modal title="Customize dashboard" onClose={onClose} size="sm">
      <p className="mb-3 text-sm text-slate-500">Tick the boxes you want to see and use the arrows to change their order. Saved for you on this browser.</p>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {rows.map((id, i) => (
          <li key={id} className="flex items-center gap-2 px-3 py-2">
            <label className="flex flex-1 cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!hidden.includes(id)} onChange={() => toggle(id)} />
              <span className={hidden.includes(id) ? 'text-slate-400 line-through' : ''}>{names[id]}</span>
            </label>
            <button type="button" className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" onClick={() => move(id, -1)} disabled={i === 0} aria-label={`Move ${names[id]} up`}>
              <ArrowUp size={15} />
            </button>
            <button type="button" className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" onClick={() => move(id, 1)} disabled={i === rows.length - 1} aria-label={`Move ${names[id]} down`}>
              <ArrowDown size={15} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const d = defaultLayout(); setOrder(d.order); setHidden(d.hidden) }}>
          Reset to default
        </button>
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onSave({ order, hidden })}>Save</button>
        </div>
      </div>
    </Modal>
  )
}
