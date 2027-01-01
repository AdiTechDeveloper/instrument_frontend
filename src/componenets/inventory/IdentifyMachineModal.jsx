import { useState } from 'react'
import { Search } from 'lucide-react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import UnitStatusBadge from './UnitStatusBadge'
import {
  useGetProductOptionsQuery,
  useIdentifyRepairMachineMutation,
  useLazyLookupUnitQuery,
} from '../../../features/inventory/inventoryApi'
import SearchSelect from '../ui/SearchSelect'

// A known unit can be this machine only while it is with a customer
const AT_CUSTOMER = ['sold', 'repaired_delivered', 'at_customer']

const errorOf = (err) => {
  const errors = err?.data?.errors
  return errors ? Object.values(errors)[0]?.[0] : err?.data?.message
}

/**
 * A repair machine booked "not known yet" reached the office: find it by its serial (a unit we know), or register
 * it as new with our serial (its label is printed from the repair page). Either way it goes under repair.
 */
export default function IdentifyMachineModal({ repairId, machine, onClose }) {
  const [query, setQuery] = useState('')
  const [searched, setSearched] = useState(null)
  const [matches, setMatches] = useState([])
  const [productId, setProductId] = useState(machine.product_id ? String(machine.product_id) : '')
  const [mfrSerial, setMfrSerial] = useState('')
  const [error, setError] = useState('')
  const [lookup, { isFetching: searching }] = useLazyLookupUnitQuery()
  const { data: products } = useGetProductOptionsQuery({ type: 'serialized', is_active: true })
  const [identify, { isLoading }] = useIdentifyRepairMachineMutation()

  const runSearch = async () => {
    const q = query.trim()
    if (!q) return
    setError('')
    try {
      const res = await lookup(q).unwrap()
      setMatches(res.data ?? [])
      setSearched(q)
      // Not found: the searched text is most likely the manufacturer serial
      if (!(res.data ?? []).length) setMfrSerial(q)
    } catch {
      setSearched(null)
    }
  }

  const save = async (body, success) => {
    setError('')
    try {
      await identify({ id: repairId, itemId: machine.item_id, ...body }).unwrap()
      toast.success(success)
      onClose()
    } catch (err) {
      setError(errorOf(err) ?? 'Could not save.')
    }
  }

  return (
    <Modal title="Identify the machine" onClose={onClose} locked={isLoading}>
      <div className="space-y-5">
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <div className="font-medium">{[machine.product, machine.description].filter(Boolean).join(' · ') || 'Machine'}</div>
          {machine.problem && <div className="text-slate-600">Complaint: {machine.problem}</div>}
        </div>

        <div>
          <label className="label mb-1.5 block">1. Find it by its serial</label>
          <div className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  runSearch()
                }
              }}
              maxLength={100}
              autoFocus
              placeholder="Scan QR or type our serial / manufacturer serial"
              className="input font-mono"
            />
            <button type="button" onClick={runSearch} disabled={searching || !query.trim()} className="btn btn-secondary">
              <Search size={16} /> {searching ? 'Searching...' : 'Search'}
            </button>
          </div>
          {searched && matches.length === 0 && (
            <p className="mt-2 text-sm text-amber-700">No machine found for “{searched}”. Register it as new below.</p>
          )}
          {matches.length > 0 && (
            <div className="mt-3 space-y-2">
              {matches.map((u) => {
                const ok = AT_CUSTOMER.includes(u.status?.value)
                return (
                  <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                    <div>
                      <span className="font-mono">{u.serial_no}</span> · {u.product?.name}
                      {u.owner_hospital && <span className="text-slate-500"> · {u.owner_hospital.name}</span>}
                      <div className="mt-0.5"><UnitStatusBadge status={u.status} /></div>
                    </div>
                    <button
                      type="button"
                      disabled={!ok || isLoading}
                      title={ok ? '' : 'Not with a customer'}
                      onClick={() => save({ unit_id: u.id }, `Identified as ${u.serial_no}. It is under repair now.`)}
                      className="btn btn-primary btn-sm"
                    >
                      This is the machine
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="border-t pt-4">
          <label className="label mb-1.5 block">2. Not found? Register it as new</label>
          <p className="mb-3 text-xs text-slate-500">It gets our serial number; print its label from the repair page and stick it on the machine.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label mb-1.5 block">Product</label>
              <SearchSelect value={productId} onChange={(e) => setProductId(e.target.value)} className="input">
                <option value="">Select product</option>
                {(products?.data ?? []).map((p) => (
                  <option key={p.value} value={p.value}>{p.label} — {p.manufacturer}</option>
                ))}
              </SearchSelect>
            </div>
            <div>
              <label className="label mb-1.5 block">Manufacturer serial (if it has one)</label>
              <input value={mfrSerial} onChange={(e) => setMfrSerial(e.target.value)} maxLength={100} className="input font-mono" />
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              disabled={!productId || isLoading}
              onClick={() => save({ product_id: Number(productId), mfr_serial_no: mfrSerial.trim() || null }, 'Registered with our serial. Print its label.')}
              className="btn btn-primary"
            >
              {isLoading ? 'Saving...' : 'Register and identify'}
            </button>
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end border-t pt-4">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Close</button>
        </div>
      </div>
    </Modal>
  )
}
