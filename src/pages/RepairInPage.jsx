import { useEffect, useRef, useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Search, Trash2, X } from 'lucide-react'
import toast from 'react-hot-toast'

import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import {
  useCreateRepairMutation,
  useGetDoctorOptionsQuery,
  useGetProductOptionsQuery,
  useLazyLookupUnitQuery,
} from '../../features/inventory/inventoryApi'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import AccessoryListInput from '../componenets/inventory/AccessoryListInput'
import { accessoryListBody } from '../lib/accessories'
import { holderText } from '../lib/holder'
import WarrantyInfo from '../componenets/inventory/WarrantyInfo'

const MAX_PHOTOS = 10
const MAX_MACHINES = 20
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
// Only a machine the customer has can come in for repair
const ACCEPTED = ['sold', 'repaired_delivered']

const newMachine = () => ({
  key: crypto.randomUUID(),
  query: '',
  searched: null, // last searched text
  matches: [],
  searching: false,
  unit: null, // existing unit chosen
  newUnit: null, // { product_id, mfr_serial_no } when not found
  problem: '',
  condition: '',
  accessories: [],
})

function FieldError({ error }) {
  return error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null
}

/**
 * Repair-in: one or more machines in one job. Default: our staff pick it up (the pickup form opens after saving);
 * if the customer dropped it at the office, choose "brought to the office" and the machine goes straight to Under repair.
 * When a machine is found by scan / serial, the hospital and doctor fill in by themselves.
 */
export default function RepairInPage() {
  const navigate = useNavigate()

  const [hospitalId, setHospitalId] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [machines, setMachines] = useState(() => [newMachine()])
  const [atOffice, setAtOffice] = useState(false)
  const [notes, setNotes] = useState('')
  const [standby, setStandby] = useState(null) // true / false, must be answered
  const [photos, setPhotos] = useState([]) // { file, url }
  const [errors, setErrors] = useState({})
  useFocusFirstError(errors)

  const { data: hospitals } = useGetHospitalOptionsQuery()
  const { data: doctors } = useGetDoctorOptionsQuery({ hospital_id: hospitalId }, { skip: !hospitalId })
  const { data: products } = useGetProductOptionsQuery({ type: 'serialized', is_active: true })
  const [lookup] = useLazyLookupUnitQuery()
  const [createRepair, { isLoading: saving }] = useCreateRepairMutation()

  const activeHospitals = (hospitals?.data ?? []).filter((h) => !h.label.endsWith('(inactive)'))

  // Free leftover preview URLs when the page closes (removed ones are freed at once)
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), [])

  const clearError = (key) => setErrors((e) => ({ ...e, [key]: undefined }))
  const patch = (i, p) => setMachines((list) => list.map((m, j) => (j === i ? { ...m, ...p } : m)))

  // Machine found: fill an empty hospital / doctor from its owner and last doctor
  const choose = (i, unit) => {
    patch(i, { unit })
    clearError(`machines.${i}.unit_id`)
    if (!hospitalId && unit.owner_hospital) {
      setHospitalId(String(unit.owner_hospital.id))
      clearError('hospital_id')
      if (unit.last_doctor) setDoctorId(String(unit.last_doctor.id))
      toast.success(`Filled from the machine: ${unit.owner_hospital.name}${unit.last_doctor ? `, ${unit.last_doctor.name}` : ''}`)
    } else if (!doctorId && unit.last_doctor && unit.owner_hospital && String(unit.owner_hospital.id) === String(hospitalId)) {
      setDoctorId(String(unit.last_doctor.id))
    }
  }

  const runSearch = async (i) => {
    const q = machines[i].query.trim()
    if (!q) return
    const taken = machines.find((m, j) => j !== i && (m.unit?.serial_no === q || m.unit?.mfr_serial_no === q))
    if (taken) return setErrors((e) => ({ ...e, [`machines.${i}.unit_id`]: 'This machine is already in the list.' }))
    patch(i, { unit: null, newUnit: null, searching: true })
    clearError(`machines.${i}.unit_id`)
    try {
      const res = await lookup(q).unwrap()
      const found = res.data ?? []
      patch(i, { searched: q, matches: found, searching: false, newUnit: found.length === 0 ? { product_id: '', mfr_serial_no: q } : null })
      if (found.length === 1) choose(i, found[0])
    } catch {
      patch(i, { searched: null, searching: false })
    }
  }

  const resetMachine = (i) => patch(i, { unit: null, newUnit: null, searched: null, matches: [], query: '' })

  const addPhotos = (fileList) => {
    const files = Array.from(fileList ?? [])
    const bad = files.find((f) => !PHOTO_TYPES.includes(f.type))
    if (bad) return setErrors((e) => ({ ...e, photos: `${bad.name}: only JPG, PNG or WEBP photos.` }))
    const big = files.find((f) => f.size > MAX_PHOTO_BYTES)
    if (big) return setErrors((e) => ({ ...e, photos: `${big.name} is larger than 5 MB.` }))
    if (photos.length + files.length > MAX_PHOTOS) return setErrors((e) => ({ ...e, photos: `At most ${MAX_PHOTOS} photos.` }))
    clearError('photos')
    setPhotos((p) => [...p, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))])
  }

  const removePhoto = (index) => {
    setPhotos((p) => {
      URL.revokeObjectURL(p[index].url)
      return p.filter((_, i) => i !== index)
    })
  }

  const blocked = (m) => m.unit && !ACCEPTED.includes(m.unit.status.value)

  const validate = () => {
    const e = {}
    if (!hospitalId) e.hospital_id = 'Select the hospital.'
    machines.forEach((m, i) => {
      if (!m.unit && !m.newUnit) e[`machines.${i}.unit_id`] = 'Search the machine by serial first.'
      if (blocked(m)) e[`machines.${i}.unit_id`] = `This unit is "${m.unit.status.label}", not at a customer.`
      if (m.newUnit) {
        if (!m.newUnit.product_id) e[`machines.${i}.product_id`] = 'Select the product.'
        if (!m.newUnit.mfr_serial_no.trim()) e[`machines.${i}.mfr_serial_no`] = 'Enter the manufacturer serial.'
      }
      if (!m.problem.trim()) e[`machines.${i}.problem`] = 'Describe the complaint.'
    })
    if (standby === null) e.standby_needed = 'Answer this question.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const onSubmit = async (ev) => {
    ev.preventDefault()
    if (!validate()) return

    const fd = new FormData()
    fd.append('hospital_id', hospitalId)
    if (doctorId) fd.append('doctor_id', doctorId)
    fd.append('received_at_office', atOffice ? '1' : '0')
    machines.forEach((m, i) => {
      if (m.unit) fd.append(`machines[${i}][unit_id]`, m.unit.id)
      if (m.newUnit) {
        fd.append(`machines[${i}][product_id]`, m.newUnit.product_id)
        fd.append(`machines[${i}][mfr_serial_no]`, m.newUnit.mfr_serial_no.trim())
      }
      fd.append(`machines[${i}][problem]`, m.problem.trim())
      if (m.condition.trim()) fd.append(`machines[${i}][condition_notes]`, m.condition.trim())
      accessoryListBody(m.accessories).forEach((a, k) => {
        fd.append(`machines[${i}][accessories][${k}][name]`, a.name)
        fd.append(`machines[${i}][accessories][${k}][qty]`, a.qty)
      })
    })
    if (notes.trim()) fd.append('notes', notes.trim())
    fd.append('standby_needed', standby ? '1' : '0')
    photos.forEach((p) => fd.append('photos[]', p.file))

    try {
      const res = await createRepair(fd).unwrap()
      const registered = machines.some((m) => m.newUnit)
      toast.success(
        atOffice
          ? registered ? 'Repair saved. New machines are registered: print their labels.' : 'Repair saved.'
          : 'Repair booked. Now schedule the pickup.'
      )
      navigate(atOffice ? `/repairs/${res.data.id}` : `/repairs/${res.data.id}?pickup=1`)
    } catch (err) {
      const fieldErrors = err?.data?.errors
      if (fieldErrors) {
        const mapped = {}
        Object.entries(fieldErrors).forEach(([k, m]) => {
          mapped[k.startsWith('photos') ? 'photos' : k] = m[0]
        })
        setErrors(mapped)
        toast.error(err.data.message ?? 'Please check the form.')
      }
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">Repair-in</h1>
        <Link to="/repairs" className="btn btn-secondary">Cancel</Link>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {/* 1. Customer */}
        <div className="card grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <label className="label mb-1.5 block">Hospital</label>
            <select
              value={hospitalId}
              onChange={(e) => {
                setHospitalId(e.target.value)
                setDoctorId('')
                clearError('hospital_id')
              }}
              className={`input ${errors.hospital_id ? 'input-error' : ''}`}
            >
              <option value="">Select hospital</option>
              {activeHospitals.map((h) => (
                <option key={h.value} value={h.value}>{h.label}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">Scan / search a machine first and its hospital and doctor fill in by themselves.</p>
            <FieldError error={errors.hospital_id} />
          </div>
          <div>
            <label className="label mb-1.5 block">Doctor (optional)</label>
            <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} disabled={!hospitalId} className="input">
              <option value="">—</option>
              {(doctors?.data ?? []).map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
            <FieldError error={errors.doctor_id} />
          </div>
          <div className="sm:col-span-2">
            <p className="label mb-1.5">How does it reach us?</p>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" name="how" checked={!atOffice} onChange={() => setAtOffice(false)} className="h-4 w-4" />
                We pick it up (schedule the pickup next)
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="how" checked={atOffice} onChange={() => setAtOffice(true)} className="h-4 w-4" />
                Customer brought it to the office
              </label>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {atOffice
                ? 'The machines go under repair now.'
                : 'The machines stay at the hospital until our staff collect them (scan the label); the office then marks them received and they go under repair.'}
            </p>
          </div>
        </div>

        {/* 2. Machines */}
        {machines.map((m, i) => {
          const ownerMismatch = m.unit?.owner_hospital && hospitalId && String(m.unit.owner_hospital.id) !== String(hospitalId)
          return (
            <div key={m.key} className="card space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Machine {machines.length > 1 ? i + 1 : ''}</h2>
                {machines.length > 1 && (
                  <button type="button" onClick={() => setMachines((list) => list.filter((_, j) => j !== i))} className="btn btn-secondary btn-sm">
                    <Trash2 size={14} /> Remove
                  </button>
                )}
              </div>

              {!m.unit && !m.newUnit && (
                <div>
                  <div className="flex gap-2">
                    <input
                      value={m.query}
                      onChange={(e) => patch(i, { query: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          runSearch(i)
                        }
                      }}
                      maxLength={100}
                      autoFocus={i === machines.length - 1}
                      placeholder="Scan QR or type our serial / manufacturer serial"
                      className={`input font-mono ${errors[`machines.${i}.unit_id`] ? 'input-error' : ''}`}
                    />
                    <button type="button" onClick={() => runSearch(i)} disabled={m.searching || !m.query.trim()} className="btn btn-secondary">
                      <Search size={16} /> {m.searching ? 'Searching...' : 'Search'}
                    </button>
                  </div>
                  <FieldError error={errors[`machines.${i}.unit_id`]} />

                  {m.searched && m.matches.length > 1 && (
                    <div className="mt-3 space-y-2">
                      <p className="text-sm text-slate-600">Several machines match. Pick one:</p>
                      {m.matches.map((u) => (
                        <button
                          type="button"
                          key={u.id}
                          onClick={() => choose(i, u)}
                          className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm hover:bg-slate-50"
                        >
                          <span>
                            <span className="font-mono">{u.serial_no}</span> · {u.product?.name}
                          </span>
                          <UnitStatusBadge status={u.status} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {m.unit && (
                <div className="space-y-3 rounded-lg border bg-slate-50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold">{m.unit.serial_no}</span>
                        <UnitStatusBadge status={m.unit.status} />
                      </div>
                      <div className="text-sm">{m.unit.product?.name} · {m.unit.product?.manufacturer?.name}</div>
                      <div className="text-xs text-slate-500">
                        Mfr serial <span className="font-mono">{m.unit.mfr_serial_no}</span> · with {holderText(m.unit.holder)}
                        {m.unit.owner_hospital ? ` · owner ${m.unit.owner_hospital.name}` : ''}
                      </div>
                    </div>
                    <button type="button" onClick={() => resetMachine(i)} className="btn btn-secondary btn-sm">
                      <X size={14} /> Change
                    </button>
                  </div>
                  <WarrantyInfo warranty={m.unit.warranty} />
                  {blocked(m) && (
                    <p className="text-sm text-red-600">
                      This unit is “{m.unit.status.label}”. Only a machine that is with a customer (sold or delivered after repair) can come in for repair.
                    </p>
                  )}
                  {!blocked(m) && ownerMismatch && (
                    <p className="text-sm text-amber-700">Note: this machine belongs to {m.unit.owner_hospital.name}, not the selected hospital.</p>
                  )}
                  <FieldError error={errors[`machines.${i}.unit_id`]} />
                </div>
              )}

              {m.newUnit && (
                <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm text-amber-800">
                      No machine found for “{m.searched}”. Register it as the hospital's machine; our serial and label are generated on save.
                    </p>
                    <button type="button" onClick={() => resetMachine(i)} className="btn btn-secondary btn-sm">
                      <X size={14} /> Search again
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label mb-1.5 block">Product</label>
                      <select
                        value={m.newUnit.product_id}
                        onChange={(e) => (patch(i, { newUnit: { ...m.newUnit, product_id: e.target.value } }), clearError(`machines.${i}.product_id`))}
                        className={`input ${errors[`machines.${i}.product_id`] ? 'input-error' : ''}`}
                      >
                        <option value="">Select product</option>
                        {(products?.data ?? []).map((p) => (
                          <option key={p.value} value={p.value}>{p.label} — {p.manufacturer}</option>
                        ))}
                      </select>
                      <FieldError error={errors[`machines.${i}.product_id`]} />
                    </div>
                    <div>
                      <label className="label mb-1.5 block">Manufacturer serial</label>
                      <input
                        value={m.newUnit.mfr_serial_no}
                        onChange={(e) => (patch(i, { newUnit: { ...m.newUnit, mfr_serial_no: e.target.value } }), clearError(`machines.${i}.mfr_serial_no`))}
                        maxLength={100}
                        className={`input font-mono ${errors[`machines.${i}.mfr_serial_no`] ? 'input-error' : ''}`}
                      />
                      <FieldError error={errors[`machines.${i}.mfr_serial_no`]} />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="label mb-1.5 block">Complaint</label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={m.problem}
                  onChange={(e) => (patch(i, { problem: e.target.value }), clearError(`machines.${i}.problem`))}
                  className={`input ${errors[`machines.${i}.problem`] ? 'input-error' : ''}`}
                />
                <FieldError error={errors[`machines.${i}.problem`]} />
              </div>
              <div>
                <label className="label mb-1.5 block">Condition at receipt (optional)</label>
                <textarea rows={2} maxLength={2000} value={m.condition} onChange={(e) => patch(i, { condition: e.target.value })} placeholder="Scratches, missing parts..." className="input" />
              </div>
              <AccessoryListInput value={m.accessories} onChange={(accessories) => patch(i, { accessories })} />
            </div>
          )
        })}
        <button
          type="button"
          onClick={() => setMachines((list) => [...list, newMachine()])}
          disabled={machines.length >= MAX_MACHINES}
          className="btn btn-secondary"
        >
          <Plus size={16} /> Add another machine
        </button>

        {/* 3. Job details */}
        <div className="card space-y-4 p-5">
          <div>
            <label className="label mb-1.5 block">Notes (optional)</label>
            <textarea rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} className="input" />
          </div>

          <div>
            <label className="label mb-1.5 block">Photos (optional, up to {MAX_PHOTOS}, 5 MB each)</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              capture="environment"
              onChange={(e) => {
                addPhotos(e.target.files)
                e.target.value = ''
              }}
              disabled={photos.length >= MAX_PHOTOS}
              className="block text-sm file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-sm"
            />
            <FieldError error={errors.photos} />
            {photos.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {photos.map((p, i) => (
                  <div key={p.url} className="relative overflow-hidden rounded-lg border">
                    <img src={p.url} alt="" className="aspect-square w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-slate-700 shadow"
                      aria-label="Remove photo"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="label mb-1.5">Standby needed?</p>
            <div className="flex gap-4 text-sm">
              {[
                [true, 'Yes, the hospital needs a standby machine'],
                [false, 'No'],
              ].map(([value, label]) => (
                <label key={String(value)} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="standby"
                    checked={standby === value}
                    onChange={() => (setStandby(value), clearError('standby_needed'))}
                    className="h-4 w-4"
                  />
                  {label}
                </label>
              ))}
            </div>
            <FieldError error={errors.standby_needed} />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving || machines.some(blocked)} className="btn btn-primary">
            {saving ? 'Saving...' : atOffice ? 'Save repair-in' : 'Save and schedule pickup'}
          </button>
        </div>
      </form>
    </div>
  )
}
