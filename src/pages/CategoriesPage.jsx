import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  useGetCategoriesQuery,
  useDeleteCategoryMutation,
} from '../../features/categories/categoriesApi'
import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import Pagination from '../componenets/ui/Pagination'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import CategoryFormModal from '../componenets/categories/CategoryFormModal'



const PER_PAGE = 15

export default function CategoriesPage() {
  const { can } = usePermission()

  const [search, setSearch] = useState('')
  const [direction, setDirection] = useState('asc')
  const [page, setPage] = useState(1)
  const [formModal, setFormModal] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const debouncedSearch = useDebounce(search, 400)

  const { data, isLoading, isFetching, isError, refetch } = useGetCategoriesQuery({
    page,
    per_page: PER_PAGE,
    sort: 'name',
    direction,
    search: debouncedSearch || undefined,
  })

  const [deleteCategory, { isLoading: isDeleting }] = useDeleteCategoryMutation()

  const rows = data?.data ?? []
  const meta = data?.meta

  useEffect(() => {
    if (meta && rows.length === 0 && page > 1) setPage(meta.last_page || 1)
  }, [meta, rows.length, page])

  const handleSearch = (value) => {
    setSearch(value)
    setPage(1)
  }

  const toggleSort = () => {
    setDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    setPage(1)
  }

  const handleDelete = async () => {
    try {
      await deleteCategory(deleteTarget.id).unwrap()
      toast.success('Category deleted.')
    } catch {
      // Error ka toast interceptor de chuka hai
    } finally {
      setDeleteTarget(null)
    }
  }

  const showActions = can('categories.update') || can('categories.delete')
  const colSpan = showActions ? 4 : 3

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Categories</h1>
        {can('categories.create') && (
          <button onClick={() => setFormModal({})} className="rounded bg-blue-600 px-4 py-2 text-white">
            Add category
          </button>
        )}
      </div>

      <div className="rounded-lg bg-white shadow">
        <div className="border-b p-4">
          <input
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            maxLength={100}
            placeholder="Search by category name"
            className="w-full max-w-sm rounded border px-3 py-2 text-sm"
          />
        </div>

        <div className="overflow-x-auto">
          <table className={`w-full text-left text-sm ${isFetching ? 'opacity-60' : ''}`}>
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="cursor-pointer px-4 py-3" onClick={toggleSort}>
                  Name {direction === 'asc' ? '↑' : '↓'}
                </th>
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
                    <p className="text-red-600">Could not load categories.</p>
                    <button onClick={refetch} className="mt-2 rounded border px-3 py-1">
                      Retry
                    </button>
                  </td>
                </tr>
              )}

              {!isLoading && !isError && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">
                    {debouncedSearch ? 'No categories match your search.' : 'No categories yet.'}
                  </td>
                </tr>
              )}

              {rows.map((c) => (
                <tr key={c.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="max-w-md truncate px-4 py-3 text-gray-600" title={c.description ?? ''}>
                    {c.description || '-'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs ${
                        c.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'
                      }`}
                    >
                      {c.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {showActions && (
                    <td className="space-x-3 px-4 py-3 text-right">
                      {can('categories.update') && (
                        <button onClick={() => setFormModal({ category: c })} className="text-blue-600">
                          Edit
                        </button>
                      )}
                      {can('categories.delete') && (
                        <button onClick={() => setDeleteTarget(c)} className="text-red-600">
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
        <CategoryFormModal
          key={formModal.category?.id ?? 'new'}
          category={formModal.category}
          onClose={() => setFormModal(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete category"
          message={`Are you sure you want to delete "${deleteTarget.name}"? This cannot be undone.`}
          loading={isDeleting}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}