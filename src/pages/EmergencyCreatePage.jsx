import { useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import useAddNew, { useDraft } from '../hooks/useAddNew'
import { Link, useNavigate } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import StockAccessoryPicker from '../componenets/inventory/StockAccessoryPicker'
import { checkStockAccessories, stockAccessoriesBody } from '../lib/accessories'

import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import { useGetDoctorOptionsQuery } from '../../features/inventory/inventoryApi'
import { useCreateEmergencyMutation } from '../../features/service/serviceApi'
import InStockUnitPicker from '../componenets/inventory/InStockUnitPicker'
import SearchSelect from '../componenets/ui/SearchSelect'

const today = () => new Date().toISOString().slice(0, 10)
const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

// Emergency: a free loan, no bill (delivery challan only). Overdue alert to the team after the expected return.
export default function EmergencyCreatePage() {
  const navigate = useNavigate()
  // "+ Add new" hospital / doctor: the form is saved and comes back as it was, with the new one chosen
  const { draft, picked } = useDraft('emergency-create')
  const [hospitalId, setHospitalId] = useState(draft?.hospitalId ?? '')
  // A new hospital has no doctor chosen yet
  const [doctorId, setDoctorId] = useState(picked?.field === 'hospitalId' ? '' : (draft?.doctorId ?? ''))
  const [reason, setReason] = useState(draft?.reason ?? '')
  const [expected, setExpected] = useState(draft?.expected ?? '')
  const [urgent, setUrgent] = useState(draft?.urgent ?? true)
  const [notes, setNotes] = useState(draft?.notes ?? '')
  const [units, setUnits] = useState(draft?.units ?? [])
  const [accessories, setAccessories] = useState(draft?.accessories ?? []) // { key, product_id, qty }
  const [errors, setErrors] = useState({})
  const { newOption, onSelect } = useAddNew('emergency-create', () => ({
    hospitalId,
    doctorId,
    reason,
    expected,
    urgent,
    notes,
    units,
    accessories,
  }))
  useFocusFirstError(errors)

  const { data: hospitals } = useGetHospitalOptionsQuery()
  const { data: doctors } = useGetDoctorOptionsQuery({ hospital_id: hospitalId }, { skip: !hospitalId })
  const [createEmergency, { isLoading }] = useCreateEmergencyMutation()
  const activeHospitals = (hospitals?.data ?? []).filter((h) => !h.label.endsWith('(inactive)'))

  const onSubmit = async (ev) => {
    ev.preventDefault()
    const e = {}
    if (!hospitalId) e.hospital_id = 'Select the hospital'
    if (!reason.trim()) e.reason = 'Why is it needed? (e.g. their machine broke before surgery)'
    if (!expected) e.expected_return_date = 'When should it come back?'
    else if (expected < today()) e.expected_return_date = 'Cannot be in the past'
    if (units.length === 0) e.units = 'Add at least one unit'
    Object.assign(e, checkStockAccessories(accessories))
    setErrors(e)
    if (Object.keys(e).length) return

    try {
      const res = await createEmergency({
        hospital_id: Number(hospitalId),
        doctor_id: doctorId ? Number(doctorId) : null,
        reason: reason.trim(),
        expected_return_date: expected,
        is_urgent: urgent,
        notes: notes.trim() || null,
        units: units.map((u) => ({ unit_id: u.id })),
        accessories: stockAccessoriesBody(accessories),
      }).unwrap()
      toast.success('Emergency saved. Now deliver it.')
      navigate(`/emergencies/${res.data.id}`)
    } catch (err) {
      if (err?.data?.errors) setErrors(Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [k, v[0]])))
    }
  }

  const general = Object.entries(errors).filter(([k]) => !/^(hospital_id|doctor_id|reason|expected_return_date|units|accessories)/.test(k))

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">New emergency</h1>
        <Link to="/emergencies" className="btn btn-secondary">Cancel</Link>
      </div>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {general.length > 0 && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{general.map(([k, m]) => <p key={k}>{m}</p>)}</div>}
        <div className="card grid gap-4 p-5 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Hospital</label>
            <SearchSelect value={hospitalId} onChange={onSelect('hospital', 'hospitalId', (v) => (setHospitalId(v), setDoctorId('')))} className={`input ${errors.hospital_id ? 'input-error' : ''}`}>
              {newOption('hospital')}
              <option value="">Select hospital</option>
              {activeHospitals.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
            </SearchSelect>
            <Err msg={errors.hospital_id} />
          </div>
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Doctor (optional)</label>
            <SearchSelect value={doctorId} onChange={onSelect('doctor', 'doctorId', setDoctorId, () => ({ hospital_ids: [Number(hospitalId)] }))} disabled={!hospitalId} className="input">
              {newOption('doctor')}
              <option value="">{hospitalId ? 'No doctor' : 'Select a hospital first'}</option>
              {(doctors?.data ?? []).map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </SearchSelect>
            <Err msg={errors.doctor_id} />
          </div>
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Reason</label>
            <input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="Their phaco broke before today's surgery list" className={`input ${errors.reason ? 'input-error' : ''}`} />
            <Err msg={errors.reason} />
          </div>
          <div>
            <label className="label mb-1.5 block">Expected back</label>
            <input type="date" min={today()} value={expected} onChange={(e) => setExpected(e.target.value)} className={`input ${errors.expected_return_date ? 'input-error' : ''}`} />
            <Err msg={errors.expected_return_date} />
          </div>
          <label className="flex items-start gap-2 pt-7 text-sm" title="Urgent emergencies are listed first and carry a red Urgent badge. Nothing else changes.">
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="mt-0.5" />
            <span>Urgent<span className="block text-xs text-slate-500">Listed first, with a badge</span></span>
          </label>
          <div className="sm:col-span-4">
            <label className="label mb-1.5 block">Notes (optional)</label>
            <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className="input" />
          </div>
          <p className="text-xs text-slate-500 sm:col-span-4">Free of charge: no bill, only a delivery challan. Our team gets an alert when it is not back by the expected date.</p>
        </div>

        <div className="card">
          <div className="border-b px-5 py-3"><h2 className="font-semibold">Units ({units.length})</h2></div>
          {units.length > 0 && (
            <ul className="divide-y">
              {units.map((u) => (
                <li key={u.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span><span className="font-mono font-medium">{u.serial_no}</span> <span className="text-slate-600">{u.product?.name}</span></span>
                  <button type="button" onClick={() => setUnits((l) => l.filter((x) => x.id !== u.id))} className="btn btn-secondary btn-sm" aria-label="Remove"><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
          )}
          <InStockUnitPicker selectedIds={units.map((u) => u.id)} onAdd={(u) => setUnits((l) => [...l, u])} disabled={units.length >= 20} />
          {errors.units && <p className="px-5 pb-3 text-xs text-red-600">{errors.units}</p>}
          <div className="border-t border-slate-100 p-5">
            <StockAccessoryPicker value={accessories} onChange={(v) => (setAccessories(v), setErrors({}))} errors={errors} />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Save emergency'}</button>
        </div>
      </form>
    </div>
  )
}
