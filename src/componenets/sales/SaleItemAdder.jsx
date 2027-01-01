import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, Plus } from 'lucide-react'
import toast from 'react-hot-toast'

import useDebounce from '../../hooks/useDebounce'
import CameraScanner from '../inventory/CameraScanner'
import { useGetBatchStocksQuery, useGetUnitsQuery, useLazyGetUnitsQuery, useLazyLookupPackQuery } from '../../../features/inventory/inventoryApi'

const UNIT_QUERY = { scope: 'own', status: 'in_stock' }
const SHOW = [['all', 'All'], ['machine', 'Machines'], ['accessory', 'Accessories']]

/**
 * One box to add anything to a sale: our own machines in stock and accessories in stock.
 * Search by name, model or serial and press "Add"; or scan a QR label (USB scanner, camera, or type the full code and
 * press Enter): a machine serial (ours or the manufacturer's) adds that machine, a pack code adds that pack.
 *
 * The list under the box shows machines and accessories in stock (a filter shows only one kind); both are searched on
 * the server, so every item in stock can be found.
 * onAddUnit(unit). onAddAccessory(stockRow) with stockRow = { product, qty_on_hand }.
 * onPack(pack, items) gets the form's latest items and returns an error text, or nothing when the pack was added.
 * Scans are handled one after another (a USB scanner can send the next code before the first one is looked up), and
 * each uses the latest props, so a quick second scan never works on an old list.
 */
export default function SaleItemAdder({ selectedUnitIds = [], items = [], onAddUnit, onAddAccessory, onPack, unitsFull = false, accessoriesFull = false }) {
  const latest = useRef({})
  useEffect(() => {
    latest.current = { selectedUnitIds, items, onAddUnit, onPack, unitsFull, accessoriesFull }
  })
  const queue = useRef(Promise.resolve())
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search, 400)
  const [show, setShow] = useState('all')
  const search20 = { per_page: 20, search: debounced.trim() || undefined }
  const { data, isFetching } = useGetUnitsQuery({ ...UNIT_QUERY, ...search20 }, { skip: show === 'accessory' })
  const { data: stockData, isFetching: stockFetching } = useGetBatchStocksQuery({ ...search20, in_stock: 1 }, { skip: show === 'machine' })
  const [findUnits] = useLazyGetUnitsQuery()
  const [lookupPack] = useLazyLookupPackQuery()
  const [busy, setBusy] = useState(0)
  const [cameraOn, setCameraOn] = useState(false)

  const machines = show === 'accessory' ? [] : (data?.data ?? []).filter((u) => !selectedUnitIds.includes(u.id))
  const accessories = show === 'machine' ? [] : (stockData?.data ?? [])

  const addUnit = (unit) => {
    if (unitsFull) return toast.error('At most 100 machines in one sale.')
    onAddUnit(unit)
  }
  const addAccessory = (row) => {
    if (accessoriesFull) return toast.error('At most 50 accessories in one sale.')
    onAddAccessory(row)
  }

  // The search box is cleared only if it still shows this code (the next scan may already be typed)
  const clearIf = (code) => setSearch((now) => (now.trim().toLowerCase() === code.toLowerCase() ? '' : now))

  // Scan / Enter: a machine with exactly this serial, else a pack with this code
  const run = async (code) => {
    try {
      const res = await findUnits({ ...UNIT_QUERY, per_page: 20, search: code }).unwrap()
      const lc = code.toLowerCase()
      const unit = (res?.data ?? []).find((u) => u.serial_no?.toLowerCase() === lc || u.mfr_serial_no?.toLowerCase() === lc)
      // Let the last scan's change render first, so latest.current sees it
      await new Promise((r) => setTimeout(r, 0))
      const now = latest.current
      if (unit) {
        if (now.selectedUnitIds.includes(unit.id)) toast(`${unit.serial_no} is already added.`, { icon: 'ℹ️' })
        else if (now.unitsFull) toast.error('At most 100 machines in one sale.')
        else {
          now.onAddUnit(unit)
          toast.success(`${unit.serial_no} added.`)
        }
        clearIf(code)
        return
      }
      try {
        const pack = (await lookupPack(code).unwrap()).data
        await new Promise((r) => setTimeout(r, 0))
        const last = latest.current
        const problem = last.accessoriesFull ? 'At most 50 accessories in one sale.' : last.onPack(pack, last.items)
        if (problem) toast.error(problem)
        else {
          toast.success(`Pack ${pack.code} added.`)
          clearIf(code)
        }
      } catch (err) {
        if (err?.status === 404) toast.error(`No machine in stock or pack with code "${code}".`)
        else toast.error('Could not look up the code.')
      }
    } catch {
      /* the interceptor shows the error toast */
    }
  }

  const addByCode = (raw) => {
    const code = raw.trim()
    if (!code) return
    setBusy((n) => n + 1)
    queue.current = queue.current.then(() => run(code)).finally(() => setBusy((n) => n - 1))
  }

  return (
    <div className="border-t bg-slate-50/60 p-5">
      <div className="flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            // A USB scanner sends Enter after the code: add it, do not submit the form
            if (e.key === 'Enter') {
              e.preventDefault()
              addByCode(search)
            }
          }}
          maxLength={100}
          placeholder="Search a machine or accessory, or scan its QR label"
          aria-label="Search or scan an item"
          className="input max-w-md flex-1"
        />
        <button type="button" onClick={() => setCameraOn((v) => !v)} className="btn btn-secondary">
          {cameraOn ? <><CameraOff size={16} /> Stop camera</> : <><Camera size={16} /> Scan with camera</>}
        </button>
        <div className="flex rounded-lg border bg-white p-0.5" role="group" aria-label="Show">
          {SHOW.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={show === value}
              onClick={() => setShow(value)}
              className={`rounded-md px-3 py-1.5 text-sm ${show === value ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {busy
          ? 'Finding it...'
          : 'Scan a machine label or an accessory pack label (or type the full serial / pack code and press Enter) to add it straight away. Accessories without a scan: the oldest packs in stock go.'}
      </p>
      {cameraOn && <CameraScanner onScan={addByCode} onClose={() => setCameraOn(false)} />}

      <div className={`mt-3 max-h-72 overflow-y-auto rounded-lg border bg-white ${isFetching || stockFetching ? 'opacity-60' : ''}`}>
        {machines.length === 0 && accessories.length === 0 && <p className="p-3 text-sm text-slate-500">Nothing in stock matches.</p>}
        {machines.map((u) => (
          <div key={`u-${u.id}`} className="flex items-center justify-between gap-3 border-b px-3 py-2 last:border-b-0">
            <div className="text-sm">
              <span className="badge mr-2 bg-sky-50 text-sky-800">Machine</span>
              <span className="font-mono font-medium">{u.serial_no}</span>
              <span className="ml-2 text-slate-600">{u.product?.name}</span>
              <span className="ml-2 text-xs text-slate-500">{u.product?.manufacturer?.name}</span>
              {/* A customer's machine that became ours (buyback / standby kept): not new */}
              {u.used && <span className="badge ml-2 bg-amber-50 text-amber-800" title={`Ours since ${u.used.since}`}>Used</span>}
            </div>
            <button type="button" onClick={() => addUnit(u)} className="btn btn-secondary btn-sm" aria-label={`Add machine ${u.serial_no}`}>
              <Plus size={14} /> Add
            </button>
          </div>
        ))}
        {accessories.map((s) => (
          <div key={`a-${s.product.id}`} className="flex items-center justify-between gap-3 border-b px-3 py-2 last:border-b-0">
            <div className="text-sm">
              <span className="badge mr-2 bg-emerald-50 text-emerald-800">Accessory</span>
              <span className="font-medium">{s.product.name}</span>
              {s.product.model_number && <span className="ml-2 font-mono text-xs text-slate-500">{s.product.model_number}</span>}
              <span className="ml-2 text-xs text-slate-500">{s.product.manufacturer} · {s.qty_on_hand} in stock</span>
            </div>
            <button type="button" onClick={() => addAccessory(s)} className="btn btn-secondary btn-sm" aria-label={`Add accessory ${s.product.name}`}>
              <Plus size={14} /> Add
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
