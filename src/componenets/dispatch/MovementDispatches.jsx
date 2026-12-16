import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRightLeft, ScanLine, Truck, Undo2 } from 'lucide-react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import DispatchCard from './DispatchCard'
import DispatchFormModal from './DispatchFormModal'
import LentAccessories from './LentAccessories'
import ReceiveByScanModal from './ReceiveByScanModal'
import usePermission from '../../hooks/usePermission'
import { COLLECTABLE_FROM, RECEIVE_BY_SCAN_TYPES } from '../../lib/dispatch'
import { useGetHospitalOptionsQuery } from '../../../features/hospitals/hospitalsApi'
import { useGetDoctorOptionsQuery } from '../../../features/inventory/inventoryApi'
import { useGetMovementQuery, useTransferMovementMutation } from '../../../features/dispatch/dispatchApi'

function TransferModal({ movement, onClose }) {
  const navigate = useNavigate()
  const [hospitalId, setHospitalId] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [error, setError] = useState('')
  const { data: hospitals } = useGetHospitalOptionsQuery()
  const { data: doctors } = useGetDoctorOptionsQuery({ hospital_id: hospitalId }, { skip: !hospitalId })
  const [transfer, { isLoading }] = useTransferMovementMutation()

  const submit = async (e) => {
    e.preventDefault()
    if (!hospitalId) return setError('Select the new hospital.')
    try {
      const res = await transfer({ id: movement.id, hospital_id: Number(hospitalId), doctor_id: doctorId ? Number(doctorId) : undefined }).unwrap()
      toast.success('Transferred. Now create the delivery to the new hospital.')
      onClose()
      navigate(`/movements/${res.data.id}?deliver=1`)
    } catch (err) {
      const errors = err?.data?.errors
      setError(errors ? Object.values(errors)[0][0] : 'Could not transfer.')
    }
  }

  return (
    <Modal title={`Transfer ${movement.type.label.toLowerCase()} to another hospital`} onClose={onClose} locked={isLoading} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          The collected unit goes straight from {movement.hospital?.name} to the new hospital. This {movement.type.label.toLowerCase()} closes as
          “transferred” and a new one opens.
        </p>
        <div>
          <label className="label mb-1.5 block">New hospital</label>
          <select value={hospitalId} onChange={(e) => (setHospitalId(e.target.value), setDoctorId(''), setError(''))} className="input">
            <option value="">Select hospital</option>
            {(hospitals?.data ?? [])
              .filter((h) => String(h.value) !== String(movement.hospital?.id) && !h.label.endsWith('(inactive)'))
              .map((h) => (
                <option key={h.value} value={h.value}>{h.label}</option>
              ))}
          </select>
        </div>
        <div>
          <label className="label mb-1.5 block">Doctor (optional)</label>
          <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} disabled={!hospitalId} className="input">
            <option value="">—</option>
            {(doctors?.data ?? []).map((d) => (
              <option key={d.value} value={d.value}>{d.label}</option>
            ))}
          </select>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Transfer'}</button>
        </div>
      </form>
    </Modal>
  )
}

/**
 * The dispatch part of any movement: Deliver / Schedule pickup / Transfer buttons and all its dispatches.
 * Used by the Movement page and the Repair detail page.
 */
export default function MovementDispatches({ movementId, autoDeliver = false, autoPickup = false }) {
  const { data, isLoading } = useGetMovementQuery(movementId)
  const [form, setForm] = useState(autoDeliver ? 'deliver' : autoPickup ? 'pickup' : null)
  const [transferOpen, setTransferOpen] = useState(false)
  const [receiving, setReceiving] = useState(false)
  const { can } = usePermission()
  const m = data?.data

  if (isLoading) return <p className="text-sm text-slate-500">Loading dispatches...</p>
  if (!m) return null

  const pickupUnits = m.items
    .filter((i) => i.unit && !i.returned_at && (COLLECTABLE_FROM[m.type.value] ?? []).includes(i.unit.status.value))
    .map((i) => ({ id: i.unit.id, serial_no: i.unit.serial_no, product: i.product }))
  // Repair job: send back only the machines ready at the office (the rest are at a vendor / still with the customer)
  const deliverUnits = m.type.value === 'repair_in'
    ? m.items
        .filter((i) => i.unit && !i.returned_at && ['under_repair', 'reserved'].includes(i.unit.status.value))
        .map((i) => ({ id: i.unit.id, serial_no: i.unit.serial_no, product: i.product }))
    : []
  // The customer brought the machine to the office: receive it straight away by scanning (demo / emergency / standby, office staff)
  const canReceiveByScan = m.status === 'open' && RECEIVE_BY_SCAN_TYPES.includes(m.type.value)
    && can('units.scan') && can('dispatches.update')
    && m.items.some((i) => i.unit && !i.returned_at && [...(COLLECTABLE_FROM[m.type.value] ?? []), 'pickup_in_transit'].includes(i.unit.status.value))
  const deliverText = m.type.value === 'repair_in' ? 'Send back to customer' : m.type.value === 'repair_out' ? 'Send to vendor' : 'Deliver'

  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Delivery and pickup</h2>
        <div className="flex flex-wrap gap-2">
          {m.can.deliver && (
            <button onClick={() => setForm('deliver')} className="btn btn-primary btn-sm"><Truck size={14} /> {deliverText}</button>
          )}
          {canReceiveByScan && (
            <button onClick={() => setReceiving(true)} className="btn btn-primary btn-sm"><ScanLine size={14} /> Customer brought it back: scan</button>
          )}
          {m.can.pickup && (
            <button onClick={() => setForm('pickup')} className="btn btn-secondary btn-sm"><Undo2 size={14} /> Schedule pickup</button>
          )}
          {m.can.transfer && (
            <button onClick={() => setTransferOpen(true)} className="btn btn-secondary btn-sm"><ArrowRightLeft size={14} /> Transfer to another hospital</button>
          )}
        </div>
      </div>

      <LentAccessories movement={m} />

      {m.dispatches.length === 0 ? (
        <p className="text-sm text-slate-500">No deliveries or pickups yet.</p>
      ) : (
        <div className="space-y-3">
          {m.dispatches.map((d) => (
            <DispatchCard key={d.id} dispatch={d} />
          ))}
        </div>
      )}

      {/* Open the form only when the backend allows it too (autoDeliver comes from the URL) */}
      {form && m.can[form] && (
        <DispatchFormModal
          movementId={m.id}
          direction={form}
          pickupUnits={form === 'pickup' ? pickupUnits : deliverUnits}
          noOtp={m.type.value === 'repair_out'}
          onClose={() => setForm(null)}
        />
      )}
      {transferOpen && <TransferModal movement={m} onClose={() => setTransferOpen(false)} />}
      {receiving && <ReceiveByScanModal movement={m} onClose={() => setReceiving(false)} />}
    </div>
  )
}
