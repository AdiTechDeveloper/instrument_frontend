import { useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import useAddNew, { useDraft } from '../hooks/useAddNew'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import AccessoryListInput from '../componenets/inventory/AccessoryListInput'
import { accessoryListBody } from '../lib/accessories'

import { useGetVendorOptionsQuery } from '../../features/vendors/vendorsApi'
import { useGetUnitQuery } from '../../features/inventory/inventoryApi'
import { useCreateVendorRepairMutation } from '../../features/service/serviceApi'
import InStockUnitPicker from '../componenets/inventory/InStockUnitPicker'
import SearchSelect from '../componenets/ui/SearchSelect'

const today = () => new Date().toISOString().slice(0, 10)
const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

// With ?unit=ID ("Send to vendor" from the repair page) that unit is already in the list. The form is built once the unit loads.
export default function VendorRepairCreatePage() {
  const [params] = useSearchParams()
  const unitId = params.get('unit')
  const { data, isLoading } = useGetUnitQuery(unitId, { skip: !unitId })

  if (unitId && isLoading) return <p className="text-slate-500">Loading...</p>
  const u = data?.data
  const initial = u ? [{ unit: { id: u.id, serial_no: u.serial_no, product: u.product, ownership: u.ownership }, problem: '' }] : []

  return <VendorRepairForm initial={initial} />
}

function VendorRepairForm({ initial }) {
  const navigate = useNavigate()
  // "+ Add new" vendor: the form is saved and comes back as it was, with the new vendor chosen
  const { draft } = useDraft('vendor-repair-create')
  const [vendorId, setVendorId] = useState(draft?.vendorId ?? '')
  const [expected, setExpected] = useState(draft?.expected ?? '')
  const [notes, setNotes] = useState(draft?.notes ?? '')
  const [lines, setLines] = useState(draft?.lines ?? initial)
  const [errors, setErrors] = useState({})
  const { newOption, onSelect } = useAddNew('vendor-repair-create', () => ({ vendorId, expected, notes, lines }))
  useFocusFirstError(errors)
  const { data: vendors } = useGetVendorOptionsQuery()
  const [create, { isLoading }] = useCreateVendorRepairMutation()

  const onSubmit = async (ev) => {
    ev.preventDefault()
    const e = {}
    if (!vendorId) e.vendor_id = 'Choose the vendor'
    if (expected && expected < today()) e.expected_return_date = 'Cannot be in the past'
    if (lines.length === 0) e.units = 'Add at least one unit'
    lines.forEach((l, i) => {
      if (!l.problem.trim()) e[`units.${i}.problem`] = 'Write what is wrong'
    })
    setErrors(e)
    if (Object.keys(e).length) return

    try {
      const res = await create({
        vendor_id: Number(vendorId),
        expected_return_date: expected || null,
        notes: notes.trim() || null,
        // Empty accessories = the repair job's list goes along by itself
        units: lines.map((l) => {
          const acc = accessoryListBody(l.accessories ?? [])
          return { unit_id: l.unit.id, problem: l.problem.trim(), ...(acc.length ? { accessories: acc } : {}) }
        }),
      }).unwrap()
      toast.success('Saved. Now send it to the vendor (Deliver).')
      navigate(`/vendor-repairs/${res.data.id}`)
    } catch (err) {
      if (err?.data?.errors) setErrors(Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [k, v[0]])))
    }
  }

  const general = Object.entries(errors).filter(([k]) => !/^(vendor_id|expected_return_date|units)/.test(k))

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">Send to repair vendor</h1>
        <Link to="/vendor-repairs" className="btn btn-secondary">Cancel</Link>
      </div>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {general.length > 0 && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{general.map(([k, m]) => <p key={k}>{m}</p>)}</div>}
        <div className="card grid gap-4 p-5 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">Vendor</label>
            <SearchSelect value={vendorId} onChange={onSelect('vendor', 'vendorId', setVendorId)} className={`input ${errors.vendor_id ? 'input-error' : ''}`}>
              {newOption('vendor')}
              <option value="">Select vendor</option>
              {(vendors?.data ?? []).filter((v) => !v.label.endsWith('(inactive)')).map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
            </SearchSelect>
            <Err msg={errors.vendor_id} />
          </div>
          <div>
            <label className="label mb-1.5 block">Expected back (optional)</label>
            <input type="date" min={today()} value={expected} onChange={(e) => setExpected(e.target.value)} className={`input ${errors.expected_return_date ? 'input-error' : ''}`} />
            <Err msg={errors.expected_return_date} />
          </div>
          <div className="sm:col-span-4">
            <label className="label mb-1.5 block">Notes (optional)</label>
            <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className="input" />
          </div>
          <p className="text-xs text-slate-500 sm:col-span-4">
            Vendor cost is not kept here. Customer machines stay on their repair job; our own in-stock units are marked "under repair".
          </p>
        </div>

        <div className="card">
          <div className="border-b px-5 py-3"><h2 className="font-semibold">Units ({lines.length})</h2></div>
          {lines.length > 0 && (
            <div className="divide-y">
              {lines.map((l, i) => (
                <div key={l.unit.id} className="grid gap-3 p-5 md:grid-cols-12">
                  <div className="md:col-span-4 text-sm">
                    <div className="font-mono font-medium">{l.unit.serial_no}</div>
                    <div className="text-slate-600">{l.unit.product?.name}</div>
                    {l.unit.ownership === 'customer' && <span className="badge badge-purple mt-1">Customer machine</span>}
                    <Err msg={errors[`units.${i}.unit_id`]} />
                  </div>
                  <div className="md:col-span-7">
                    <label className="label mb-1.5 block">Problem</label>
                    <input
                      value={l.problem}
                      maxLength={2000}
                      onChange={(e) => setLines((list) => list.map((x, j) => (j === i ? { ...x, problem: e.target.value } : x)))}
                      className={`input ${errors[`units.${i}.problem`] ? 'input-error' : ''}`}
                    />
                    <Err msg={errors[`units.${i}.problem`]} />
                    <div className="mt-3">
                      <AccessoryListInput
                        label="Accessories sent with it (optional)"
                        value={l.accessories ?? []}
                        onChange={(accessories) => setLines((list) => list.map((x, j) => (j === i ? { ...x, accessories } : x)))}
                      />
                      {l.unit.ownership === 'customer' && (l.accessories ?? []).length === 0 && (
                        <p className="mt-1 text-xs text-slate-500">Left empty: what came with the machine on its repair job goes with it.</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-end justify-end md:col-span-1">
                    <button type="button" onClick={() => setLines((list) => list.filter((_, j) => j !== i))} className="btn btn-secondary btn-sm" aria-label="Remove"><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <InStockUnitPicker
            query={{ scope: 'all', status: 'under_repair,in_stock' }}
            placeholder="Search units under repair (or our in-stock units)"
            selectedIds={lines.map((l) => l.unit.id)}
            onAdd={(unit) => setLines((list) => [...list, { unit, problem: '' }])}
            disabled={lines.length >= 50}
          />
          {errors.units && <p className="px-5 pb-3 text-xs text-red-600">{errors.units}</p>}
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </div>
  )
}
