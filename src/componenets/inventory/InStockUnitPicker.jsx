import { useState } from 'react'
import { Camera, CameraOff, Plus } from 'lucide-react'
import toast from 'react-hot-toast'

import useDebounce from '../../hooks/useDebounce'
import CameraScanner from './CameraScanner'
import { useGetUnitsQuery, useLazyGetUnitsQuery } from '../../../features/inventory/inventoryApi'

/**
 * Unit search + "Add" list. Default: our own "In stock" units (sale, demo, emergency, standby).
 * query for other units: e.g. { scope: 'all', status: 'under_repair,in_stock' } for a vendor repair.
 * selectedIds: units already chosen (not listed). onAdd(unit) gets the whole unit object.
 * Barcode: scan the QR label with a USB scanner (it types the serial and presses Enter) or "Scan with camera";
 * an exact serial match (ours or the manufacturer's) adds the unit straight away.
 */
export default function InStockUnitPicker({
  selectedIds = [],
  onAdd,
  disabled = false,
  query = { scope: 'own', status: 'in_stock' },
  placeholder = 'Search by product name or serial, or scan the barcode',
  addLabel = 'Add',
}) {
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search, 400)
  const { data, isFetching } = useGetUnitsQuery({
    ...query,
    per_page: 20,
    search: debounced || undefined,
  })
  const available = (data?.data ?? []).filter((u) => !selectedIds.includes(u.id))
  const [findUnits, { isFetching: scanning }] = useLazyGetUnitsQuery()
  const [cameraOn, setCameraOn] = useState(false)

  // Scan / Enter: find the unit with exactly this serial and add it
  const addByCode = async (raw) => {
    const code = raw.trim()
    if (!code || disabled) return
    try {
      const res = await findUnits({ ...query, per_page: 20, search: code }).unwrap()
      const lc = code.toLowerCase()
      const unit = (res?.data ?? []).find((u) => u.serial_no?.toLowerCase() === lc || u.mfr_serial_no?.toLowerCase() === lc)
      if (!unit) {
        toast.error(`No available unit with serial ${code}.`)
        return
      }
      if (selectedIds.includes(unit.id)) {
        toast(`${unit.serial_no} is already added.`, { icon: 'ℹ️' })
      } else {
        onAdd(unit)
        toast.success(`${unit.serial_no} added.`)
      }
      setSearch('')
    } catch {
      /* the interceptor shows the error toast */
    }
  }

  return (
    <div className="border-t bg-slate-50/60 p-5">
      <div className="flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            // A USB scanner sends Enter after the serial: add the unit, do not submit the form
            if (e.key === 'Enter') {
              e.preventDefault()
              addByCode(search)
            }
          }}
          maxLength={100}
          placeholder={placeholder}
          className="input max-w-md flex-1"
        />
        <button type="button" onClick={() => setCameraOn((v) => !v)} disabled={disabled} className="btn btn-secondary">
          {cameraOn ? <><CameraOff size={16} /> Stop camera</> : <><Camera size={16} /> Scan with camera</>}
        </button>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {scanning ? 'Finding the unit...' : 'Scan the QR label (or type the full serial and press Enter) to add it straight away.'}
      </p>
      {cameraOn && <CameraScanner onScan={addByCode} onClose={() => setCameraOn(false)} />}
      <div className={`mt-3 max-h-64 overflow-y-auto rounded-lg border bg-white ${isFetching ? 'opacity-60' : ''}`}>
        {available.length === 0 && <p className="p-3 text-sm text-slate-500">No matching units found.</p>}
        {available.map((u) => (
          <div key={u.id} className="flex items-center justify-between gap-3 border-b px-3 py-2 last:border-b-0">
            <div className="text-sm">
              <span className="font-mono font-medium">{u.serial_no}</span>
              <span className="ml-2 text-slate-600">{u.product?.name}</span>
              <span className="ml-2 text-xs text-slate-500">{u.product?.manufacturer?.name}</span>
              {u.ownership === 'customer' && <span className="badge badge-purple ml-2">Customer{u.owner_hospital ? `: ${u.owner_hospital.name}` : ''}</span>}
              {/* A customer's machine that became ours (buyback / standby kept): not new */}
              {u.used && <span className="badge ml-2 bg-amber-50 text-amber-800" title={`Ours since ${u.used.since}`}>Used</span>}
              {query.status?.includes(',') && <span className="ml-2 text-xs text-slate-500">{u.status?.label}</span>}
            </div>
            <button type="button" onClick={() => onAdd(u)} disabled={disabled} className="btn btn-secondary btn-sm">
              <Plus size={14} /> {addLabel}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
