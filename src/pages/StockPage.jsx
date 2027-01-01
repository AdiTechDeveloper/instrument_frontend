import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useGetManufacturerOptionsQuery } from '../../features/manufacturers/manufacturersApi'
import { useGetCategoryOptionsQuery } from '../../features/categories/categoriesApi'
import { useGetSubcategoryOptionsQuery } from '../../features/categories/subcategoriesApi'
import {
  useGetBatchStocksQuery,
  useGetLowStockQuery,
  useGetProductOptionsQuery,
  useGetUnitStatusesQuery,
  useGetUnitsQuery,
} from '../../features/inventory/inventoryApi'
import Pagination from '../componenets/ui/Pagination'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import PacksModal from '../componenets/inventory/PacksModal'
import { holderText } from '../lib/holder'
import { formatDate } from '../lib/download'
import SearchSelect from '../componenets/ui/SearchSelect'

const TABS = [
  { key: 'own', label: 'Own stock' },
  { key: 'repair', label: 'Repair stock' },
  { key: 'accessories', label: 'Accessories' },
  { key: 'low', label: 'Low stock' },
]

const EMPTY = { search: '', manufacturer_id: '', category_id: '', subcategory_id: '', product_id: '', status: '', low_only: '' }
const selectClass = 'input w-auto'

function Select({ value, onChange, placeholder, options }) {
  return (
    <SearchSelect value={value} onChange={(e) => onChange(e.target.value)} className={selectClass}>
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </SearchSelect>
  )
}

export default function StockPage() {
  const { can } = usePermission()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'own'
  const isLow = tab === 'low'
  const isUnits = !isLow && tab !== 'accessories'

  // Starting status filter from ?status=on_demo (dashboard links)
  const [filters, setFilters] = useState(() => ({ ...EMPTY, status: params.get('status') ?? '' }))
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(filters.search, 400)

  // Tab change: reset the filters and page
  const changeTab = (key) => {
    setParams({ tab: key })
    setFilters(EMPTY)
    setPage(1)
  }

  const setFilter = (key, value) => {
    setFilters((f) => ({
      ...f,
      [key]: value,
      ...(key === 'category_id' ? { subcategory_id: '', product_id: '' } : {}),
      ...(key === 'manufacturer_id' || key === 'subcategory_id' ? { product_id: '' } : {}),
    }))
    setPage(1)
  }

  const { data: manufacturers } = useGetManufacturerOptionsQuery()
  const { data: categories } = useGetCategoryOptionsQuery()
  const { data: subcategories } = useGetSubcategoryOptionsQuery(
    filters.category_id ? { category_id: filters.category_id } : undefined
  )
  const { data: products } = useGetProductOptionsQuery(
    {
      type: isUnits ? 'serialized' : 'batch',
      manufacturer_id: filters.manufacturer_id || undefined,
      category_id: filters.category_id || undefined,
      subcategory_id: filters.subcategory_id || undefined,
    },
    { skip: !isUnits }
  )
  const { data: statuses } = useGetUnitStatusesQuery()

  const common = {
    page,
    per_page: 20,
    search: debouncedSearch || undefined,
    manufacturer_id: filters.manufacturer_id || undefined,
    category_id: filters.category_id || undefined,
    subcategory_id: filters.subcategory_id || undefined,
  }

  const unitsQuery = useGetUnitsQuery(
    { ...common, scope: tab, product_id: filters.product_id || undefined, status: filters.status || undefined },
    { skip: !isUnits || !can('units.view') }
  )
  const batchQuery = useGetBatchStocksQuery(
    { ...common, low_only: filters.low_only || undefined },
    { skip: isUnits || isLow || !can('stock.view') }
  )

  const q = isUnits ? unitsQuery : batchQuery
  const rows = q.data?.data ?? []
  const hasFilters = Object.values(filters).some(Boolean)
  const allowed = isLow ? can('units.view') || can('stock.view') : isUnits ? can('units.view') : can('stock.view')

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Stock</h1>
        <div className="flex gap-2">
          {can('purchases.create') && <Link to="/purchases/new" className="btn btn-secondary">New purchase</Link>}
          {can('repairs.create') && <Link to="/repairs/new" className="btn btn-primary">Repair-in</Link>}
        </div>
      </div>

      <div className="mb-4 flex gap-1 border-b">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => changeTab(t.key)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
              tab === t.key ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!allowed ? (
        <div className="card p-6 text-slate-600">You don't have permission to view this tab.</div>
      ) : isLow ? (
        <LowStockTable canBuy={can('purchases.create')} />
      ) : (
        <div className="card">
          <div className="flex flex-wrap gap-3 border-b p-4">
            <input
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
              maxLength={100}
              placeholder={isUnits ? 'Search product, model, serial or mfr serial' : 'Search product or model'}
              className="input max-w-xs"
            />
            <Select value={filters.manufacturer_id} onChange={(v) => setFilter('manufacturer_id', v)} placeholder="All manufacturers" options={manufacturers?.data ?? []} />
            <Select value={filters.category_id} onChange={(v) => setFilter('category_id', v)} placeholder="All categories" options={categories?.data ?? []} />
            <Select value={filters.subcategory_id} onChange={(v) => setFilter('subcategory_id', v)} placeholder="All subcategories" options={subcategories?.data ?? []} />
            {isUnits && (
              <>
                <Select value={filters.product_id} onChange={(v) => setFilter('product_id', v)} placeholder="All products" options={products?.data ?? []} />
                <Select value={filters.status} onChange={(v) => setFilter('status', v)} placeholder="All statuses" options={statuses?.data ?? []} />
              </>
            )}
            {!isUnits && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={filters.low_only === 'true'} onChange={(e) => setFilter('low_only', e.target.checked ? 'true' : '')} className="h-4 w-4" />
                Low stock only
              </label>
            )}
            {hasFilters && (
              <button onClick={() => (setFilters(EMPTY), setPage(1))} className="btn btn-secondary btn-sm">Clear filters</button>
            )}
          </div>

          <div className="overflow-x-auto">
            {isUnits ? (
              <UnitsTable tab={tab} rows={rows} q={q} hasFilters={hasFilters} />
            ) : (
              <BatchTable rows={rows} q={q} hasFilters={hasFilters} />
            )}
          </div>
          <Pagination meta={q.data?.meta} onPageChange={setPage} />
        </div>
      )}
    </div>
  )
}

function StateRows({ q, rows, colSpan, empty }) {
  if (q.isLoading) {
    return (
      <tr><td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
    )
  }
  if (q.isError) {
    return (
      <tr>
        <td colSpan={colSpan} className="px-4 py-8 text-center">
          <p className="text-red-600">Could not load stock.</p>
          <button onClick={q.refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
        </td>
      </tr>
    )
  }
  if (rows.length === 0) {
    return <tr><td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">{empty}</td></tr>
  }
  return null
}

function UnitsTable({ tab, rows, q, hasFilters }) {
  const isRepair = tab === 'repair'
  const colSpan = isRepair ? 6 : 5

  return (
    <table className={`data-table ${q.isFetching ? 'opacity-60' : ''}`}>
      <thead>
        <tr>
          <th className="px-4 py-3">Serial</th>
          <th className="px-4 py-3">Product</th>
          {isRepair && <th className="px-4 py-3">Owner</th>}
          <th className="px-4 py-3">Status</th>
          <th className="px-4 py-3">With</th>
          <th className="px-4 py-3">Since</th>
        </tr>
      </thead>
      <tbody>
        <StateRows
          q={q}
          rows={rows}
          colSpan={colSpan}
          empty={hasFilters ? 'No units match your filters.' : isRepair ? 'No customer machines with us.' : 'No units yet. Add a purchase.'}
        />
        {!q.isLoading && !q.isError && rows.map((u) => (
          <tr key={u.id} className="border-t">
            <td className="px-4 py-3">
              <Link to={`/units/${u.id}`} className="link-action font-mono">{u.serial_no}</Link>
              {u.used && <span className="badge ml-2 bg-amber-50 text-amber-800" title={`Ours since ${u.used.since} (buyback / exchange)`}>Used</span>}
              <div className="font-mono text-xs text-slate-500">{u.mfr_serial_no}</div>
            </td>
            <td className="px-4 py-3">
              <div>{u.product?.name}</div>
              <div className="text-xs text-slate-500">
                {u.product?.manufacturer?.name}
                {u.product?.category ? ` · ${u.product.category}` : ''}
              </div>
            </td>
            {isRepair && <td className="px-4 py-3">{u.owner_hospital?.name ?? '-'}</td>}
            <td className="px-4 py-3"><UnitStatusBadge status={u.status} /></td>
            <td className="px-4 py-3">{holderText(u.holder)}</td>
            <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(u.created_at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function BatchTable({ rows, q, hasFilters }) {
  const [packsOf, setPacksOf] = useState(null)
  return (
    <>
    <table className={`data-table ${q.isFetching ? 'opacity-60' : ''}`}>
      <thead>
        <tr>
          <th className="px-4 py-3">Product</th>
          <th className="px-4 py-3">Manufacturer</th>
          <th className="px-4 py-3">Category</th>
          <th className="px-4 py-3 text-right">On hand</th>
          <th className="px-4 py-3 text-right">Reorder level</th>
          <th className="px-4 py-3 text-right">Packs</th>
        </tr>
      </thead>
      <tbody>
        <StateRows q={q} rows={rows} colSpan={6} empty={hasFilters ? 'No accessories match your filters.' : 'No batch products yet.'} />
        {!q.isLoading && !q.isError && rows.map((r) => (
          <tr key={r.product.id} className="border-t">
            <td className="px-4 py-3">
              <div className="font-medium">{r.product.name}</div>
              <div className="text-xs text-slate-500">
                {r.product.model_number}
                {r.product.pack_size ? ` · Pack of ${r.product.pack_size}` : ''}
              </div>
            </td>
            <td className="px-4 py-3">{r.product.manufacturer ?? '-'}</td>
            <td className="px-4 py-3">
              {r.product.category ?? '-'}
              {r.product.subcategory && <div className="text-xs text-slate-500">{r.product.subcategory}</div>}
            </td>
            <td className="px-4 py-3 text-right">
              <span className={`font-semibold ${r.is_low ? 'text-red-600' : ''}`}>{r.qty_on_hand}</span>
              {r.is_low && <span className="badge ml-2 bg-red-50 text-red-700">Low</span>}
            </td>
            <td className="px-4 py-3 text-right text-slate-600">{r.reorder_level ?? '-'}</td>
            <td className="px-4 py-3 text-right">
              <button onClick={() => setPacksOf(r)} className="link-action">Codes & labels</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    {packsOf && <PacksModal stock={packsOf} onClose={() => setPacksOf(null)} />}
    </>
  )
}

/** Machines and accessories at or below their low stock alert level (set in the product form): what to order again. */
function LowStockTable({ canBuy }) {
  const { data, isLoading, isError } = useGetLowStockQuery()
  const rows = data?.data ?? []

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <p className="text-sm text-slate-600">
          Products whose stock is at or below their <span className="font-medium">Low stock alert</span> level (Products → edit). Machines count our own units in stock.
        </p>
        {canBuy && rows.length > 0 && <Link to="/purchases/new" className="btn btn-primary btn-sm">New purchase</Link>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Manufacturer</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3 text-right">In stock</th>
              <th className="px-4 py-3 text-right">Alert at</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">Loading...</td></tr>}
            {isError && <tr><td colSpan={5} className="px-4 py-6 text-center text-red-600">Could not load the list.</td></tr>}
            {!isLoading && !isError && rows.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">Nothing is low. Set a "Low stock alert at" level on a product to watch it.</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.product_id}>
                <td className="px-4 py-3">
                  <span className="font-medium">{r.product}</span>
                  {r.model_number && <span className="block text-xs text-slate-500">{r.model_number}</span>}
                </td>
                <td className="px-4 py-3 text-slate-600">{r.manufacturer ?? '-'}</td>
                <td className="px-4 py-3 text-slate-600">{r.type === 'batch' ? 'Accessory' : 'Machine'}</td>
                <td className="px-4 py-3 text-right">
                  <span className="font-semibold text-red-600">{r.qty}</span>
                  {r.qty === 0 && <span className="badge ml-2 bg-red-50 text-red-700">Out</span>}
                </td>
                <td className="px-4 py-3 text-right text-slate-600">{r.reorder_level}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
