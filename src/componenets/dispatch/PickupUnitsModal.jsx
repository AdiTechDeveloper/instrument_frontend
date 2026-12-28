import { useState } from 'react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import { useChangePickupUnitsMutation } from '../../../features/dispatch/dispatchApi'
import { pickupChoices } from '../../lib/dispatch'

/**
 * The person at the hospital (or the office) ticks what this pickup really takes. Machines already scanned stay ticked.
 * When every ticked machine is already scanned, the pickup is done and the rest stays at the hospital.
 */
export default function PickupUnitsModal({ dispatch: d, onClose }) {
  const [changeUnits, { isLoading }] = useChangePickupUnitsMutation()
  const choices = pickupChoices(d)
  const inHand = (u) => u.status.value === 'pickup_in_transit'
  const [chosen, setChosen] = useState(() => new Set(choices.filter((u) => d.unit_ids?.includes(u.id) ?? true).map((u) => u.id)))
  const [error, setError] = useState('')

  const toggle = (id) =>
    setChosen((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const willFinish = chosen.size > 0 && choices.filter((u) => chosen.has(u.id)).every(inHand)

  const submit = async (e) => {
    e.preventDefault()
    if (chosen.size === 0 && !d.movement?.to_identify?.length) return setError('Tick at least one machine. If nothing is picked up, cancel the pickup.')
    try {
      const res = await changeUnits({ id: d.id, unit_ids: [...chosen] }).unwrap()
      toast.success(res.data.status === 'delivered' ? 'Pickup done. The customer and the doctor get the "pickup done" message.' : 'Pickup list saved.')
      onClose()
    } catch (err) {
      const list = err?.data?.errors
      setError(list ? Object.values(list)[0][0] : (err?.data?.message ?? 'Could not save.'))
    }
  }

  return (
    <Modal title={`Machines on pickup #${d.id}`} onClose={onClose} locked={isLoading} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Tick what is picked up now. Untick what stays at the hospital: it stays on the {d.movement?.type?.label?.toLowerCase() ?? 'job'}.
          Machines in hand (scanned) stay ticked. No label? Match the plate serial on the machine.
        </p>
        <ul className="divide-y rounded-lg border">
          {choices.map((u) => (
            <li key={u.id}>
              <label className={`flex items-center gap-3 p-3 ${inHand(u) ? '' : 'cursor-pointer'}`}>
                <input type="checkbox" className="h-5 w-5" checked={chosen.has(u.id)} disabled={inHand(u) || isLoading} onChange={() => (toggle(u.id), setError(''))} />
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-sm">{u.serial_no}</span>
                  <span className="block text-sm text-slate-600">{u.product}</span>
                  {u.mfr_serial_no && <span className="block text-xs text-slate-500">Plate serial: {u.mfr_serial_no}</span>}
                </span>
                {inHand(u) ? <span className="badge bg-emerald-50 text-emerald-700">In hand</span> : <span className="badge badge-gray">{d.movement?.vendor ? 'At vendor' : 'At hospital'}</span>}
              </label>
            </li>
          ))}
          {choices.length === 0 && <li className="p-3 text-sm text-slate-500">No machine of this job is at the hospital.</li>}
        </ul>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {willFinish && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Every ticked machine is scanned: saving finishes the pickup.</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={isLoading} className="btn btn-primary">
            {isLoading ? 'Saving...' : willFinish ? 'Save and finish pickup' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
