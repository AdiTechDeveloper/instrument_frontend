import { useDeferredValue, useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { X } from 'lucide-react'
import StockAccessoryPicker from '../componenets/inventory/StockAccessoryPicker'
import { checkStockAccessories, stockAccessoriesBody } from '../lib/accessories'

import { useGetRepairQuery, useGetRepairsQuery } from '../../features/inventory/inventoryApi'
import { useOpenStandbyCaseMutation } from '../../features/service/serviceApi'
import InStockUnitPicker from '../componenets/inventory/InStockUnitPicker'
import SearchSelect from '../componenets/ui/SearchSelect'

const today = () => new Date().toISOString().slice(0, 10)
const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

/**
 * New standby case: always from the repair job of customer machine A (a customer machine reaches us only through a
 * repair job, so there is no "by serial" route). Any open repair job without a case; "Standby needed" ones first.
 * If the job has several machines, choose which. Standby units / accessories can be given at the same time.
 */
export default function StandbyCreatePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [repairId, setRepairId] = useState(params.get('repair') ?? '')
  const [standbyUnits, setStandbyUnits] = useState([])
  const [accessories, setAccessories] = useState([]) // { key, product_id, qty }
  const [machineId, setMachineId] = useState('')
  const [repairFilter, setRepairFilter] = useState('')
  const [expected, setExpected] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})
  useFocusFirstError(errors)

  // Open repair jobs without a standby case; search (hospital / serial / product) on the server
  const search = useDeferredValue(repairFilter.trim())
  const { data: repairs, isFetching: loadingRepairs } = useGetRepairsQuery({
    status: 'open',
    without_standby_case: 1,
    search: search || undefined,
    per_page: 100,
  })
  const { data: chosenData } = useGetRepairQuery(repairId, { skip: !repairId })
  const [openCase, { isLoading }] = useOpenStandbyCaseMutation()
  const list = repairs?.data ?? []
  // Jobs marked "Standby needed" first
  const shownRepairs = [...list.filter((r) => r.standby_needed), ...list.filter((r) => !r.standby_needed)]
  // A repair job can have several machines: a case is for one machine, so choose which
  const chosenRepair = repairId ? chosenData?.data : null
  const repairMachines = (chosenRepair?.machines ?? []).filter((m) => !m.done)
  const repairLabel = (r) => {
    const ms = r.machines ?? (r.unit ? [r.unit] : [])
    const first = ms[0]
    const more = ms.length > 1 ? ` +${ms.length - 1} more` : ''
    const what = first?.to_identify ? `to identify (${first.product ?? first.description ?? ''})` : `${first?.serial_no ?? ''} (${first?.product ?? ''})`
    return `#${r.id} · ${r.hospital?.name ?? ''} · ${what}${more}${r.standby_needed ? ' · standby needed' : ''}`
  }

  const onSubmit = async (ev) => {
    ev.preventDefault()
    const e = {}
    if (!repairId) e.repair_movement_id = 'Choose the repair job'
    else if (repairMachines.length > 1 && !machineId) e.customer_unit_id = 'Choose which machine needs standby'
    Object.assign(e, checkStockAccessories(accessories))
    if (expected && expected < today()) e.expected_return_date = 'Cannot be in the past'
    setErrors(e)
    if (Object.keys(e).length) return

    try {
      const res = await openCase({
        repair_movement_id: Number(repairId),
        // The repair line: also works for a machine not identified yet (it gets its unit at the office)
        ...(machineId ? { repair_item_id: Number(machineId) } : {}),
        standby_unit_ids: standbyUnits.map((u) => u.id),
        accessories: stockAccessoriesBody(accessories),
        expected_return_date: expected || null,
        notes: notes.trim() || null,
      }).unwrap()
      toast.success(standbyUnits.length || accessories.length ? 'Case opened. Now deliver the standby unit(s).' : 'Case opened.')
      navigate(`/standby/${res.data.id}`)
    } catch (err) {
      if (err?.data?.errors) setErrors(Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [k, v[0]])))
    }
  }

  const general = Object.entries(errors).filter(([k]) => !/^(repair_movement_id|customer_unit_id|expected_return_date|standby_unit_ids|accessories)/.test(k))
  const unitsError = Object.entries(errors).find(([k]) => k.startsWith('standby_unit_ids'))?.[1]

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">New standby case</h1>
        <Link to="/standby" className="btn btn-secondary">Cancel</Link>
      </div>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {general.length > 0 && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{general.map(([k, m]) => <p key={k}>{m}</p>)}</div>}

        <div className="card space-y-4 p-5">
          <h2 className="font-semibold">Customer machine (A): its repair job</h2>
          <p className="text-xs text-slate-500">
            Choose the repair job of the customer's machine. The case is linked to it and the hospital comes from it.
            No repair job yet? Book the repair first (Inventory → Repairs → Repair-in), then open the case.
          </p>
          <div className="space-y-2">
            <input
              value={repairFilter}
              onChange={(e) => setRepairFilter(e.target.value)}
              maxLength={100}
              placeholder="Search repair by hospital, serial or product"
              className="input max-w-xl"
            />
            <SearchSelect
              value={repairId}
              onChange={(e) => (setRepairId(e.target.value), setMachineId(''), setErrors({}))}
              className={`input max-w-xl ${errors.repair_movement_id ? 'input-error' : ''}`}
            >
              <option value="">{loadingRepairs ? 'Loading...' : 'Select the repair job'}</option>
              {chosenRepair && !shownRepairs.some((r) => r.id === chosenRepair.id) && (
                <option value={chosenRepair.id}>{repairLabel(chosenRepair)}</option>
              )}
              {shownRepairs.map((r) => (
                <option key={r.id} value={r.id}>{repairLabel(r)}</option>
              ))}
            </SearchSelect>
            {!loadingRepairs && shownRepairs.length === 0 && (
              <p className="mt-1 text-xs text-slate-500">{search ? 'No open repair job matches.' : 'No open repair job without a standby case.'}</p>
            )}
            <Err msg={errors.repair_movement_id} />
            {repairMachines.length > 1 && (
              <div>
                <label className="label mb-1.5 block">Which machine needs standby?</label>
                <SearchSelect value={machineId} onChange={(e) => setMachineId(e.target.value)} className={`input max-w-xl ${errors.customer_unit_id ? 'input-error' : ''}`}>
                  <option value="">Select the machine</option>
                  {repairMachines.map((m) => (
                    <option key={m.item_id} value={m.item_id}>
                      {m.to_identify
                        ? `Not identified yet · ${[m.product, m.description].filter(Boolean).join(' · ')}`
                        : `${m.serial_no}${m.mfr_serial_no ? ` / ${m.mfr_serial_no}` : ''} · ${m.product}`}
                    </option>
                  ))}
                </SearchSelect>
              </div>
            )}
            <Err msg={errors.customer_unit_id} />
          </div>
        </div>

        <div className="card">
          <div className="border-b px-5 py-3">
            <h2 className="font-semibold">Standby units, optional now ({standbyUnits.length})</h2>
            <p className="text-xs text-slate-500">
              Our in-stock units lent until A is repaired. One machine can need more than one unit. You can also give more later from the case page.
            </p>
          </div>
          {standbyUnits.length > 0 && (
            <ul className="divide-y">
              {standbyUnits.map((u) => (
                <li key={u.id} className="flex items-center justify-between px-5 py-2 text-sm">
                  <span><span className="font-mono font-medium">{u.serial_no}</span> <span className="text-slate-600">{u.product?.name}</span></span>
                  <button type="button" onClick={() => setStandbyUnits((l) => l.filter((x) => x.id !== u.id))} className="btn btn-secondary btn-sm" aria-label="Remove">
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {unitsError && <p className="px-5 pb-2 text-xs text-red-600">{unitsError}</p>}
          <InStockUnitPicker
            selectedIds={standbyUnits.map((u) => u.id)}
            onAdd={(u) => setStandbyUnits((l) => [...l, u])}
            disabled={standbyUnits.length >= 20}
          />
          <div className="border-t p-5">
            <StockAccessoryPicker value={accessories} onChange={(v) => (setAccessories(v), setErrors({}))} errors={errors} />
          </div>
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
