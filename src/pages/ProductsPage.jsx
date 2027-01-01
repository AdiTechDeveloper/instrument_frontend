import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useCreateLink, usePeekDraft } from '../hooks/useAddNew'
import useDebounce from '../hooks/useDebounce'
import { useGetManufacturerOptionsQuery } from '../../features/manufacturers/manufacturersApi'
import { useGetCategoryOptionsQuery } from '../../features/categories/categoriesApi'
import { useGetSubcategoryOptionsQuery } from '../../features/categories/subcategoriesApi'
import { useDeleteProductMutation, useGetProductsQuery } from '../../features/products/productsApi'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import ProductFormModal from '../componenets/products/ProductFormModal'
import Pagination from '../componenets/ui/Pagination'
import StatusBadge from '../componenets/ui/StatusBadge'
import SearchSelect from '../componenets/ui/SearchSelect'


const PER_PAGE = 15

const EMPTY_FILTERS = {
  search: '',
  manufacturer_id: '',
  category_id: '',
  subcategory_id: '',
  type: '',
  is_active: '',
}

const selectClass = 'input w-auto'

export default function ProductsPage() {
  const { can } = usePermission()

  // Coming from the topbar search (?q=...): the search box is filled
  const [searchParams] = useSearchParams()
  const urlQ = searchParams.get('q') ?? ''
  const [seenQ, setSeenQ] = useState(urlQ)
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, search: urlQ })
  const [sort, setSort] = useState('name')
  const [direction, setDirection] = useState('asc')
  const [page, setPage] = useState(1)
  if (urlQ !== seenQ) {
    setSeenQ(urlQ)
    setFilters({ ...EMPTY_FILTERS, search: urlQ })
    setPage(1)
  }
  // Opened from another form's "+ Add new" (?new=1&for=...): the Add form opens straight away
  const link = useCreateLink('products.create')
  // Back from creating something for this page's own form: reopen that form as it was
  const draft = usePeekDraft('product-form')
  const [formModal, setFormModal] = useState(() => (link.open ? { viaLink: true } : draft ? { product: draft.product ?? undefined } : null)) // null = closed, {} = new, { product } = edit
  const [deleteTarget, setDeleteTarget] = useState(null)

  const debouncedSearch = useDebounce(filters.search, 400)

  // Data for the filter dropdowns
  const { data: manufacturerOptions } = useGetManufacturerOptionsQuery()
  const { data: categoryOptions } = useGetCategoryOptionsQuery()
  const { data: subcategoryOptions } = useGetSubcategoryOptionsQuery(
    filters.category_id ? { category_id: filters.category_id } : undefined
  )

  const { data, isLoading, isFetching, isError, refetch } = useGetProductsQuery({
    page,
    per_page: PER_PAGE,
    sort,
    direction,
    search: debouncedSearch || undefined,
    manufacturer_id: filters.manufacturer_id || undefined,
    category_id: filters.category_id || undefined,
    subcategory_id: filters.subcategory_id || undefined,
    type: filters.type || undefined,
    is_active: filters.is_active || undefined,
  })

  const [deleteProduct, { isLoading: isDeleting }] = useDeleteProductMutation()

  const rows = data?.data ?? []
  const meta = data?.meta

  // If the last page is empty after a delete, go to the previous page (adjusted in render, not in an effect)
  const lastPage = Math.max(1, meta?.last_page ?? 1)
  if (meta && rows.length === 0 && page > lastPage) setPage(lastPage)

  // Any filter change starts from page 1. A category change resets the subcategory filter.
  const setFilter = (key, value) => {
    setFilters((f) => ({
      ...f,
      [key]: value,
      ...(key === 'category_id' ? { subcategory_id: '' } : {}),
    }))
    setPage(1)
  }

  const toggleSort = (field) => {
    if (sort === field) {
      setDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSort(field)
      setDirection('asc')
    }
    setPage(1)
  }

  const handleDelete = async () => {
    try {
      await deleteProduct(deleteTarget.id).unwrap()
      toast.success('Product deleted.')
    } catch {
      // The interceptor has already toasted 403/404
    } finally {
      setDeleteTarget(null)
    }
  }

  const arrow = (field) => (sort === field ? (direction === 'asc' ? ' ↑' : ' ↓') : '')
  const hasFilters = Object.values(filters).some(Boolean)
  const showActions = can('products.update') || can('products.delete')
  const colSpan = showActions ? 9 : 8

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Products</h1>
        {can('products.create') && (
          <button onClick={() => setFormModal({})} className="btn btn-primary">
            Add product
          </button>
        )}
      </div>

      <div className="card">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <input
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            maxLength={100}
            placeholder="Search name, model or HSN"
            className="input max-w-xs"
          />

          <SearchSelect
            value={filters.manufacturer_id}
            onChange={(e) => setFilter('manufacturer_id', e.target.value)}
            className={selectClass}
          >
            <option value="">All manufacturers</option>
            {(manufacturerOptions?.data ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            value={filters.category_id}
            onChange={(e) => setFilter('category_id', e.target.value)}
            className={selectClass}
          >
            <option value="">All categories</option>
            {(categoryOptions?.data ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            value={filters.subcategory_id}
            onChange={(e) => setFilter('subcategory_id', e.target.value)}
            className={selectClass}
          >
            <option value="">All subcategories</option>
            {(subcategoryOptions?.data ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect value={filters.type} onChange={(e) => setFilter('type', e.target.value)} className={selectClass}>
            <option value="">All types</option>
            <option value="serialized">Serialized</option>
            <option value="batch">Batch</option>
          </SearchSelect>

          <SearchSelect
            value={filters.is_active}
            onChange={(e) => setFilter('is_active', e.target.value)}
            className={selectClass}
          >
            <option value="">All status</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </SearchSelect>

          {hasFilters && (
            <button
              onClick={() => {
                setFilters(EMPTY_FILTERS)
                setPage(1)
              }}
              className="btn btn-secondary btn-sm"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="cursor-pointer whitespace-nowrap px-4 py-3" onClick={() => toggleSort('name')}>
                  Name{arrow('name')}
                </th>
                <th
                  className="cursor-pointer whitespace-nowrap px-4 py-3"
                  onClick={() => toggleSort('model_number')}
                >
                  Model{arrow('model_number')}
                </th>
                <th className="px-4 py-3">Manufacturer</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Type</th>
                <th className="whitespace-nowrap px-4 py-3">GST</th>
                <th className="whitespace-nowrap px-4 py-3">Warranty</th>
                <th className="px-4 py-3">Status</th>
                {showActions && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>

            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              )}

              {isError && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center">
                    <p className="text-red-600">Could not load products.</p>
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">
                      Retry
                    </button>
                  </td>
                </tr>
              )}

              {!isLoading && !isError && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">
                    {hasFilters ? 'No products match your filters.' : 'No products yet.'}
                  </td>
                </tr>
              )}

              {rows.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3">{p.model_number}</td>
                  <td className="px-4 py-3">{p.manufacturer?.name ?? '-'}</td>
                  <td className="px-4 py-3">
                    <div>{p.category?.name ?? '-'}</div>
                    {p.subcategory?.name && (
                      <div className="text-xs text-gray-500">{p.subcategory.name}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${p.type === 'batch' ? 'badge-purple' : 'badge-blue'}`}>
                      {p.type === 'batch' ? 'Batch' : 'Serialized'}
                    </span>
                    {p.type === 'batch' && (
                      <div className="mt-1 text-xs text-gray-500">
                        Pack of {p.pack_size}
                        {p.tracks_expiry ? ' · expiry' : ''}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{Number(p.gst_rate)}%</td>
                  <td className="whitespace-nowrap px-4 py-3">{p.default_warranty_months} mo</td>
                  <td className="px-4 py-3">
                    <StatusBadge active={p.is_active} />
                  </td>
                  {showActions && (
                    <td className="space-x-3 whitespace-nowrap px-4 py-3 text-right">
                      {can('products.update') && (
                        <button onClick={() => setFormModal({ product: p })} className="link-action">
                          Edit
                        </button>
                      )}
                      {can('products.delete') && (
                        <button onClick={() => setDeleteTarget(p)} className="link-danger">
                          Delete
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {formModal && (
        <ProductFormModal
          key={formModal.product?.id ?? 'new'}
          product={formModal.product}
          initial={formModal.viaLink ? link.prefill : undefined}
          onClose={(created) => {
            setFormModal(null)
            if (formModal.viaLink) link.finish(created)
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete product"
          message={`Are you sure you want to delete "${deleteTarget.name}"? This cannot be undone.`}
          loading={isDeleting}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}