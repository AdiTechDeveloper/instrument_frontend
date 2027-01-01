import { useState } from 'react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import { useSwapPickupUnitMutation } from '../../../features/dispatch/dispatchApi'
import { pickupChoices } from '../../lib/dispatch'
import SearchSelect from '../ui/SearchSelect'

const label = (u) => `${u.serial_no} · ${u.product ?? 'Machine'}${u.mfr_serial_no ? ` · Mfr ${u.mfr_serial_no}` : ''}`

/**
 * Office, when the pickup reaches the office: another machine came than the one ticked at the hospital (same model,
 * label gone). Check the manufacturer serial on the machine's plate: the ticked one goes back on the job at the
 * hospital, the one that came is collected on this pickup. Then "Received at office" as usual.
 */
export default function SwapUnitModal({ dispatch: d, onClose }) {
  const [swap, { isLoading }] = useSwapPickupUnitMutation()
  const units = d.movement?.units ?? []
  const onItsWay = units.filter((u) => u.status.value === 'pickup_in_transit' && !u.returned && (d.unit_ids ? d.unit_ids.includes(u.id) : true))
  const stillThere = pickupChoices(d).filter((u) => u.status.value !== 'pickup_in_transit')
  const [notCame, setNotCame] = useState(onItsWay.length === 1 ? String(onItsWay[0].id) : '')
  const [came, setCame] = useState('')
  const [error, setError] = useState('')

  const a = onItsWay.find((u) => String(u.id) === notCame)
  const b = stillThere.find((u) => String(u.id) === came)
  const otherModel = a && b && a.product !== b.product

  const submit = async (e) => {
    e.preventDefault()
    if (!notCame || !came) return setError('Choose both machines.')
    try {
      await swap({ id: d.id, unit_id: Number(notCame), came_unit_id: Number(came) }).unwrap()
      toast.success(`Corrected: ${b.serial_no} is on this pickup, ${a.serial_no} stays at the hospital.`)
      onClose()
    } catch (err) {
      const list = err?.data?.errors
      setError(list ? Object.values(list)[0][0] : (err?.data?.message ?? 'Could not save.'))
    }
  }

  return (
    <Modal title="Another machine came" onClose={onClose} locked={isLoading} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Check the manufacturer serial on the machine&rsquo;s own plate. The machine ticked at the hospital goes back on the
          {` ${d.movement?.type?.label?.toLowerCase() ?? 'job'}`} at the hospital; the one that came is collected on this pickup. Then press
          &ldquo;Received at office&rdquo;.
        </p>
        <div>
          <label className="label mb-1.5 block" htmlFor={`swap-a-${d.id}`}>Ticked, but did not come</label>
          <SearchSelect id={`swap-a-${d.id}`} value={notCame} onChange={(e) => (setNotCame(e.target.value), setError(''))} className="input">
            <option value="">Choose...</option>
            {onItsWay.map((u) => <option key={u.id} value={u.id}>{label(u)}</option>)}
          </SearchSelect>
        </div>
        <div>
          <label className="label mb-1.5 block" htmlFor={`swap-b-${d.id}`}>Came instead</label>
          <SearchSelect id={`swap-b-${d.id}`} value={came} onChange={(e) => (setCame(e.target.value), setError(''))} className="input">
            <option value="">Choose...</option>
            {stillThere.map((u) => <option key={u.id} value={u.id}>{label(u)}</option>)}
          </SearchSelect>
        </div>
        {otherModel && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">These are different products. Check again before saving.</p>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Correct the pickup'}</button>
        </div>
      </form>
    </Modal>
  )
}
