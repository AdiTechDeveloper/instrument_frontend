import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'


import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import Pagination from '../componenets/ui/Pagination'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import SubcategoryFormModal from '../componenets/subcategories/SubcategoryFormModal'
import { useDeleteSubcategoryMutation, useGetSubcategoriesQuery } from '../../features/categories/subcategoriesApi'
import { useGetCategoryOptionsQuery } from '../../features/categories/categoriesApi'

const PER_PAGE = 15

export default function SubcategoriesPage() {
  const { can } = usePermission()

  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [direction, setDirection] = useState('asc')
  const [page, setPage] = useState(1)
  const [formModal, setFormModal] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const debouncedSearch = useDebounce(search, 400)

  const { data: categoryOptions } = useGetCategoryOptionsQuery()

  const { data, isLoading, isFetching, isError, refetch } = useGetSubcategoriesQuery({
    page,
    per_page: PER_PAGE,
    sort: 'name',
    direction,
    search: debouncedSearch || undefined,
    category_id: categoryId || undefined,
  })

  const [deleteSubcategory, { isLoading: isDeleting }] = useDeleteSubcategoryMutation()

  const rows = data?.data ?? []
  const meta = data?.meta

  useEffect(() => {
    if (meta && rows.length === 0 && page > 1) setPage(meta.last_page || 1)
  }, [meta, rows.length, page])

  const handleSearch = (value) => {
    setSearch(value)
    setPage(1)
  }

  const handleCategoryFilter = (value) => {
    setCategoryId(value)
    setPage(1)
  }

  const toggleSort = () => {
    setDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    setPage(1)
  }

  const handleDelete = async () => {
    try {
      await deleteSubcategory(deleteTarget.id).unwrap()
      toast.success('Subcategory deleted.')
    } catch {
      // 403/404/409 ka toast interceptor de chuka hai
    } finally {
      setDeleteTarget(null)
    }
  }

  const showActions = can('subcategories.update') || can('subcategories.delete')
  const colSpan = showActions ? 5 : 4
  const hasFilters = Boolean(debouncedSearch || categoryId)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Subcategories</h1>
        {can('subcategories.create') && (
          <button onClick={() => setFormModal({})} className="rounded bg-blue-600 px-4 py-2 text-white">
            Add subcategory
          </button>
        )}
      </div>

      <div className="rounded-lg bg-white shadow">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <input
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            maxLength={100}
            placeholder="Search by subcategory name"
            className="w-full max-w-sm rounded border px-3 py-2 text-sm"
          />
          <select
            value={categoryId}
            onChange={(e) => handleCategoryFilter(e.target.value)}
            className="rounded border bg-white px-3 py-2 text-sm"
          >
            <option value="">All categories</option>
            {(categoryOptions?.data ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className={`w-full text-left text-sm ${isFetching ? 'opacity-60' : ''}`}>
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="cursor-pointer px-4 py-3" onClick={toggleSort}>
                  Name {direction === 'asc' ? '↑' : '↓'}
                </th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Description</th>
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
                    <p className="text-red-600">Could not load subcategories.</p>
                    <button onClick={refetch} className="mt-2 rounded border px-3 py-1">
                      Retry
                    </button>
                  </td>
                </tr>
              )}

              {!isLoading && !isError && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">
                    {hasFilters ? 'No subcategories match your filters.' : 'No subcategories yet.'}
                  </td>
                </tr>
              )}

              {rows.map((s) => (
                <tr key={s.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3">{s.category?.name ?? '-'}</td>
                  <td className="max-w-md truncate px-4 py-3 text-gray-600" title={s.description ?? ''}>
                    {s.description || '-'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs ${
                        s.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'
                      }`}
                    >
                      {s.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {showActions && (
                    <td className="space-x-3 px-4 py-3 text-right">
                      {can('subcategories.update') && (
                        <button onClick={() => setFormModal({ subcategory: s })} className="text-blue-600">
                          Edit
                        </button>
                      )}
                      {can('subcategories.delete') && (
                        <button onClick={() => setDeleteTarget(s)} className="text-red-600">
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
        <SubcategoryFormModal
          key={formModal.subcategory?.id ?? 'new'}
          subcategory={formModal.subcategory}
          onClose={() => setFormModal(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete subcategory"
          message={`Are you sure you want to delete "${deleteTarget.name}"? This cannot be undone.`}
          loading={isDeleting}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}