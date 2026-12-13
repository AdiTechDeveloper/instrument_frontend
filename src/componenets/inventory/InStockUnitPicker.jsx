import { useState } from 'react'
import { Plus } from 'lucide-react'

import useDebounce from '../../hooks/useDebounce'
import { useGetUnitsQuery } from '../../../features/inventory/inventoryApi'

/**
 * Units ki search + "Add" list. Default: hamari (own) "In stock" units (sale, demo, emergency, standby).
 * query se dusre units bhi: jaise vendor repair ke liye { scope: 'all', status: 'under_repair,in_stock' }.
 * selectedIds: jo pehle se chuni hain (list mein nahi dikhengi). onAdd(unit) poora unit object deta hai.
 */
export default function InStockUnitPicker({
  selectedIds = [],
  onAdd,
  disabled = false,
  query = { scope: 'own', status: 'in_stock' },
  placeholder = 'Search in-stock units by serial or product',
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

  return (
    <div className="border-t bg-slate-50/60 p-5">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        maxLength={100}
        placeholder={placeholder}
        className="input max-w-md"
      />
      <div className={`mt-3 max-h-64 overflow-y-auto rounded-lg border bg-white ${isFetching ? 'opacity-60' : ''}`}>
        {available.length === 0 && <p className="p-3 text-sm text-slate-500">No matching units found.</p>}
        {available.map((u) => (
          <div key={u.id} className="flex items-center justify-between gap-3 border-b px-3 py-2 last:border-b-0">
            <div className="text-sm">
              <span className="font-mono font-medium">{u.serial_no}</span>
              <span className="ml-2 text-slate-600">{u.product?.name}</span>
              <span className="ml-2 text-xs text-slate-500">{u.product?.manufacturer?.name}</span>
              {u.ownership === 'customer' && <span className="badge badge-purple ml-2">Customer{u.owner_hospital ? `: ${u.owner_hospital.name}` : ''}</span>}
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
