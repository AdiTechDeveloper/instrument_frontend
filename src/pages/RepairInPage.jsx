import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import toast from 'react-hot-toast'

import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import {
  useCreateRepairMutation,
  useGetDoctorOptionsQuery,
  useGetProductOptionsQuery,
  useLazyLookupUnitQuery,
} from '../../features/inventory/inventoryApi'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import { holderText } from '../lib/holder'
import WarrantyInfo from '../componenets/inventory/WarrantyInfo'

const MAX_PHOTOS = 10
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
// Sirf customer ke paas wali machine repair ke liye aa sakti hai
const ACCEPTED = ['sold', 'repaired_delivered']

function FieldError({ error }) {
  return error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null
}

export default function RepairInPage() {
  const navigate = useNavigate()
  const searchRef = useRef(null)

  const [hospitalId, setHospitalId] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [query, setQuery] = useState('')
  const [searched, setSearched] = useState(null) // last searched text
  const [unit, setUnit] = useState(null) // existing unit chosen
  const [newUnit, setNewUnit] = useState(null) // { product_id, mfr_serial_no } when not found
  const [problem, setProblem] = useState('')
  const [condition, setCondition] = useState('')
  const [notes, setNotes] = useState('')
  const [standby, setStandby] = useState(null) // true / false, must be answered
  const [photos, setPhotos] = useState([]) // { file, url }
  const [errors, setErrors] = useState({})

  const { data: hospitals } = useGetHospitalOptionsQuery()
  const { data: doctors } = useGetDoctorOptionsQuery({ hospital_id: hospitalId }, { skip: !hospitalId })
  const { data: products } = useGetProductOptionsQuery({ type: 'serialized', is_active: true })
  const [lookup, { data: lookupData, isFetching: searching }] = useLazyLookupUnitQuery()
  const [createRepair, { isLoading: saving }] = useCreateRepairMutation()

  const matches = useMemo(() => (searched ? (lookupData?.data ?? []) : []), [lookupData, searched])
  const activeHospitals = (hospitals?.data ?? []).filter((h) => !h.label.endsWith('(inactive)'))

  // Page band hone par bache hue preview URLs free karo (remove par turant free hote hain)
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), [])

  const clearError = (key) => setErrors((e) => ({ ...e, [key]: undefined }))

  const runSearch = async (e) => {
    e?.preventDefault()
    const q = query.trim()
    if (!q) return
    setUnit(null)
    setNewUnit(null)
    clearError('unit_id')
    try {
      const res = await lookup(q).unwrap()
      setSearched(q)
      const found = res.data ?? []
      if (found.length === 1) setUnit(found[0])
      if (found.length === 0) setNewUnit({ product_id: '', mfr_serial_no: q })
    } catch {
      setSearched(null)
    }
  }

  const resetMachine = () => {
    setUnit(null)
    setNewUnit(null)
    setSearched(null)
    setQuery('')
    setTimeout(() => searchRef.current?.focus(), 0)
  }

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

  const unitBlocked = unit && !ACCEPTED.includes(unit.status.value)
  const ownerMismatch = unit?.owner_hospital && hospitalId && String(unit.owner_hospital.id) !== String(hospitalId)

  const validate = () => {
    const e = {}
    if (!hospitalId) e.hospital_id = 'Select the hospital.'
    if (!unit && !newUnit) e.unit_id = 'Search the machine by serial first.'
    if (unitBlocked) e.unit_id = `This unit is "${unit.status.label}", not at a customer.`
    if (newUnit) {
      if (!newUnit.product_id) e.product_id = 'Select the product.'
      if (!newUnit.mfr_serial_no.trim()) e.mfr_serial_no = 'Enter the manufacturer serial.'
    }
    if (!problem.trim()) e.problem = 'Describe the complaint.'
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
    if (unit) fd.append('unit_id', unit.id)
    if (newUnit) {
      fd.append('product_id', newUnit.product_id)
      fd.append('mfr_serial_no', newUnit.mfr_serial_no.trim())
    }
    fd.append('problem', problem.trim())
    if (condition.trim()) fd.append('condition_notes', condition.trim())
    if (notes.trim()) fd.append('notes', notes.trim())
    fd.append('standby_needed', standby ? '1' : '0')
    photos.forEach((p) => fd.append('photos[]', p.file))

    try {
      const res = await createRepair(fd).unwrap()
      toast.success(
        res.data.registered_here
          ? `Machine registered as ${res.data.unit.serial_no}. Print its label.`
          : 'Repair-in saved.'
      )
      navigate(`/repairs/${res.data.id}`)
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
        </div>

        {/* 2. Machine */}
        <div className="card space-y-4 p-5">
          <h2 className="font-semibold">Machine</h2>

          {!unit && !newUnit && (
            <div>
              <div className="flex gap-2">
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && runSearch(e)}
                  maxLength={100}
                  autoFocus
                  placeholder="Scan QR or type our serial / manufacturer serial"
                  className={`input font-mono ${errors.unit_id ? 'input-error' : ''}`}
                />
                <button type="button" onClick={runSearch} disabled={searching || !query.trim()} className="btn btn-secondary">
                  <Search size={16} /> {searching ? 'Searching...' : 'Search'}
                </button>
              </div>
              <FieldError error={errors.unit_id} />

              {matches.length > 1 && (
                <div className="mt-3 space-y-2">
                  <p className="text-sm text-slate-600">Several machines match. Pick one:</p>
                  {matches.map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => setUnit(m)}
                      className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm hover:bg-slate-50"
                    >
                      <span>
                        <span className="font-mono">{m.serial_no}</span> · {m.product?.name}
                      </span>
                      <UnitStatusBadge status={m.status} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {unit && (
            <div className="space-y-3 rounded-lg border bg-slate-50 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold">{unit.serial_no}</span>
                    <UnitStatusBadge status={unit.status} />
                  </div>
                  <div className="text-sm">{unit.product?.name} · {unit.product?.manufacturer?.name}</div>
                  <div className="text-xs text-slate-500">
                    Mfr serial <span className="font-mono">{unit.mfr_serial_no}</span> · with {holderText(unit.holder)}
                    {unit.owner_hospital ? ` · owner ${unit.owner_hospital.name}` : ''}
                  </div>
                </div>
                <button type="button" onClick={resetMachine} className="btn btn-secondary btn-sm">
                  <X size={14} /> Change
                </button>
              </div>
              <WarrantyInfo warranty={unit.warranty} />
              {unitBlocked && (
                <p className="text-sm text-red-600">
                  This unit is “{unit.status.label}”. Only a machine that is with a customer (sold or delivered after repair) can come in for repair.
                </p>
              )}
              {!unitBlocked && ownerMismatch && (
                <p className="text-sm text-amber-700">Note: this machine belongs to {unit.owner_hospital.name}, not the selected hospital.</p>
              )}
              <FieldError error={errors.unit_id} />
            </div>
          )}

          {newUnit && (
            <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/50 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm text-amber-800">
                  No machine found for “{searched}”. Register it as the hospital's machine; our serial and label are generated on save.
                </p>
                <button type="button" onClick={resetMachine} className="btn btn-secondary btn-sm">
                  <X size={14} /> Search again
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label mb-1.5 block">Product</label>
                  <select
                    value={newUnit.product_id}
                    onChange={(e) => {
                      setNewUnit((n) => ({ ...n, product_id: e.target.value }))
                      clearError('product_id')
                    }}
                    className={`input ${errors.product_id ? 'input-error' : ''}`}
                  >
                    <option value="">Select product</option>
                    {(products?.data ?? []).map((p) => (
                      <option key={p.value} value={p.value}>{p.label} — {p.manufacturer}</option>
                    ))}
                  </select>
                  <FieldError error={errors.product_id} />
                </div>
                <div>
                  <label className="label mb-1.5 block">Manufacturer serial</label>
                  <input
                    value={newUnit.mfr_serial_no}
                    onChange={(e) => {
                      setNewUnit((n) => ({ ...n, mfr_serial_no: e.target.value }))
                      clearError('mfr_serial_no')
                    }}
                    maxLength={100}
                    className={`input font-mono ${errors.mfr_serial_no ? 'input-error' : ''}`}
                  />
                  <FieldError error={errors.mfr_serial_no} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3. Complaint */}
        <div className="card space-y-4 p-5">
          <h2 className="font-semibold">Complaint and condition</h2>
          <div>
            <label className="label mb-1.5 block">Complaint</label>
            <textarea
              rows={3}
              maxLength={2000}
              value={problem}
              onChange={(e) => (setProblem(e.target.value), clearError('problem'))}
              className={`input ${errors.problem ? 'input-error' : ''}`}
            />
            <FieldError error={errors.problem} />
          </div>
          <div>
            <label className="label mb-1.5 block">Condition at receipt (optional)</label>
            <textarea rows={2} maxLength={2000} value={condition} onChange={(e) => setCondition(e.target.value)} placeholder="Scratches, missing parts, accessories received..." className="input" />
            <FieldError error={errors.condition_notes} />
          </div>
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
          <button type="submit" disabled={saving || unitBlocked} className="btn btn-primary">
            {saving ? 'Saving...' : 'Save repair-in'}
          </button>
        </div>
      </form>
    </div>
  )
}
