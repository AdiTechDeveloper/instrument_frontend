import { useState } from 'react'
import toast from 'react-hot-toast'
import {
  useGetCategoriesQuery,
  useDeleteCategoryMutation,
} from '../../features/categories/categoriesApi'
import usePermission from '../hooks/usePermission'
import { useCreateLink } from '../hooks/useAddNew'
import useDebounce from '../hooks/useDebounce'
import Pagination from '../componenets/ui/Pagination'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import StatusBadge from '../componenets/ui/StatusBadge'
import CategoryFormModal from '../componenets/categories/CategoryFormModal'



const PER_PAGE = 15

export default function CategoriesPage() {
  const { can } = usePermission()

  const [search, setSearch] = useState('')
  const [direction, setDirection] = useState('asc')
  const [page, setPage] = useState(1)
  // Opened from another form's "+ Add new" (?new=1&for=...): the Add form opens straight away
  const link = useCreateLink('categories.create')
  const [formModal, setFormModal] = useState(() => (link.open ? { viaLink: true } : null)) // null = closed, {} = new, { category } = edit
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

  // If the last page is empty after a delete, go to the previous page (adjusted in render, not in an effect)
  const lastPage = Math.max(1, meta?.last_page ?? 1)
  if (meta && rows.length === 0 && page > lastPage) setPage(lastPage)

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
      // The interceptor has already shown the error toast
    } finally {
      setDeleteTarget(null)
    }
  }

  const showActions = can('categories.update') || can('categories.delete')
  const colSpan = showActions ? 4 : 3

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Categories</h1>
        {can('categories.create') && (
          <button onClick={() => setFormModal({})} className="btn btn-primary">
            Add category
          </button>
        )}
      </div>

      <div className="card">
        <div className="border-b p-4">
          <input
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            maxLength={100}
            placeholder="Search by category name"
            className="input max-w-sm"
          />
        </div>

        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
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
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">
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
                    <StatusBadge active={c.is_active} />
                  </td>
                  {showActions && (
                    <td className="space-x-3 px-4 py-3 text-right">
                      {can('categories.update') && (
                        <button onClick={() => setFormModal({ category: c })} className="link-action">
                          Edit
                        </button>
                      )}
                      {can('categories.delete') && (
                        <button onClick={() => setDeleteTarget(c)} className="link-danger">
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
          onClose={(created) => {
            setFormModal(null)
            if (formModal.viaLink) link.finish(created)
          }}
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