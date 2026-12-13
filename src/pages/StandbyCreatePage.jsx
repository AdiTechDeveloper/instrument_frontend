import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'

import { useGetRepairsQuery, useLazyLookupUnitQuery } from '../../features/inventory/inventoryApi'
import { useOpenStandbyCaseMutation } from '../../features/service/serviceApi'
import InStockUnitPicker from '../componenets/inventory/InStockUnitPicker'

const today = () => new Date().toISOString().slice(0, 10)
const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

/**
 * Naya standby case: customer machine A ki repair-in se (jahan "Standby needed" bola tha), ya kisi bhi customer
 * machine ke serial se. Saath mein pehla standby unit B bhi de sakte ho (baad mein bhi de sakte ho).
 */
export default function StandbyCreatePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [mode, setMode] = useState('repair')
  const [repairId, setRepairId] = useState(params.get('repair') ?? '')
  const [serial, setSerial] = useState('')
  const [found, setFound] = useState(null)
  const [standby, setStandby] = useState(null)
  const [expected, setExpected] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})

  const { data: repairs } = useGetRepairsQuery({ standby_needed: true, per_page: 100 })
  const [lookup, { isFetching: looking }] = useLazyLookupUnitQuery()
  const [openCase, { isLoading }] = useOpenStandbyCaseMutation()
  const waiting = (repairs?.data ?? []).filter((r) => r.status === 'open' && !r.standby_case)

  const findUnit = async () => {
    setErrors({})
    setFound(null)
    try {
      // lookup ek list deta hai (exact match: hamara serial ya mfr serial)
      const res = await lookup(serial.trim()).unwrap()
      const units = res.data ?? []
      const customer = units.find((u) => u.ownership === 'customer')
      if (!units.length) return setErrors({ customer_unit_id: 'No unit with this serial.' })
      if (!customer) return setErrors({ customer_unit_id: 'This is our own unit. Choose the customer machine.' })
      setFound(customer)
    } catch {
      setErrors({ customer_unit_id: 'No unit with this serial.' })
    }
  }

  const onSubmit = async (ev) => {
    ev.preventDefault()
    const e = {}
    if (mode === 'repair' && !repairId) e.repair_movement_id = 'Choose the repair'
    if (mode === 'unit' && !found) e.customer_unit_id = 'Find the customer machine first'
    if (expected && expected < today()) e.expected_return_date = 'Cannot be in the past'
    setErrors(e)
    if (Object.keys(e).length) return

    try {
      const res = await openCase({
        ...(mode === 'repair' ? { repair_movement_id: Number(repairId) } : { customer_unit_id: found.id }),
        standby_unit_id: standby?.id ?? null,
        expected_return_date: expected || null,
        notes: notes.trim() || null,
      }).unwrap()
      toast.success(standby ? 'Case opened. Now deliver the standby unit.' : 'Case opened.')
      navigate(`/standby/${res.data.id}`)
    } catch (err) {
      if (err?.data?.errors) setErrors(Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [k, v[0]])))
    }
  }

  const general = Object.entries(errors).filter(([k]) => !/^(repair_movement_id|customer_unit_id|expected_return_date)/.test(k))

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">New standby case</h1>
        <Link to="/standby" className="btn btn-secondary">Cancel</Link>
      </div>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {general.length > 0 && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{general.map(([k, m]) => <p key={k}>{m}</p>)}</div>}

        <div className="card space-y-4 p-5">
          <h2 className="font-semibold">Customer machine (A)</h2>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" checked={mode === 'repair'} onChange={() => setMode('repair')} /> From a repair-in</label>
            <label className="flex items-center gap-2"><input type="radio" checked={mode === 'unit'} onChange={() => setMode('unit')} /> By serial</label>
          </div>
          {mode === 'repair' ? (
            <div>
              <select value={repairId} onChange={(e) => setRepairId(e.target.value)} className={`input max-w-xl ${errors.repair_movement_id ? 'input-error' : ''}`}>
                <option value="">Select a repair that needs standby</option>
                {waiting.map((r) => (
                  <option key={r.id} value={r.id}>#{r.id} · {r.hospital?.name} · {r.unit?.serial_no} ({r.unit?.product})</option>
                ))}
              </select>
              {waiting.length === 0 && <p className="mt-1 text-xs text-slate-500">No open repair with "Standby needed" and no case yet.</p>}
              <Err msg={errors.repair_movement_id} />
            </div>
          ) : (
            <div>
              <div className="flex max-w-xl gap-2">
                <input value={serial} onChange={(e) => setSerial(e.target.value)} maxLength={100} placeholder="Our serial or manufacturer serial" className="input" />
                <button type="button" onClick={findUnit} disabled={!serial.trim() || looking} className="btn btn-secondary">{looking ? 'Finding...' : 'Find'}</button>
              </div>
              {found && (
                <p className="mt-2 text-sm">
                  <span className="font-mono">{found.serial_no}</span> · {found.product?.name} · {found.status?.label}
                  {found.owner_hospital && <> · owner <span className="font-medium">{found.owner_hospital.name}</span></>}
                </p>
              )}
              <Err msg={errors.customer_unit_id} />
            </div>
          )}
        </div>

        <div className="card">
          <div className="border-b px-5 py-3">
            <h2 className="font-semibold">Standby unit (B), optional now</h2>
            <p className="text-xs text-slate-500">Our in-stock unit lent until A is repaired. You can also give it later from the case page.</p>
          </div>
          {standby ? (
            <div className="flex items-center justify-between px-5 py-3 text-sm">
              <span><span className="font-mono font-medium">{standby.serial_no}</span> <span className="text-slate-600">{standby.product?.name}</span></span>
              <button type="button" onClick={() => setStandby(null)} className="btn btn-secondary btn-sm">Change</button>
            </div>
          ) : (
            <InStockUnitPicker onAdd={setStandby} addLabel="Choose" />
          )}
          <div className="grid gap-4 border-t p-5 sm:grid-cols-4">
            <div>
              <label className="label mb-1.5 block">Expected back (optional)</label>
              <input type="date" min={today()} value={expected} onChange={(e) => setExpected(e.target.value)} className={`input ${errors.expected_return_date ? 'input-error' : ''}`} />
              <Err msg={errors.expected_return_date} />
            </div>
            <div className="sm:col-span-3">
              <label className="label mb-1.5 block">Notes (optional)</label>
              <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className="input" />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Open case'}</button>
        </div>
      </form>
    </div>
  )
}
