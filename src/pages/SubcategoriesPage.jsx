import { useState } from 'react'
import toast from 'react-hot-toast'


import usePermission from '../hooks/usePermission'
import { useCreateLink, usePeekDraft } from '../hooks/useAddNew'
import useDebounce from '../hooks/useDebounce'
import Pagination from '../componenets/ui/Pagination'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import StatusBadge from '../componenets/ui/StatusBadge'
import SubcategoryFormModal from '../componenets/subcategories/SubcategoryFormModal'
import { useDeleteSubcategoryMutation, useGetSubcategoriesQuery } from '../../features/categories/subcategoriesApi'
import { useGetCategoryOptionsQuery } from '../../features/categories/categoriesApi'
import SearchSelect from '../componenets/ui/SearchSelect'

const PER_PAGE = 15

export default function SubcategoriesPage() {
  const { can } = usePermission()

  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [direction, setDirection] = useState('asc')
  const [page, setPage] = useState(1)
  // Opened from another form's "+ Add new" (?new=1&for=...): the Add form opens straight away
  const link = useCreateLink('subcategories.create')
  // Back from creating something for this page's own form: reopen that form as it was
  const draft = usePeekDraft('subcategory-form')
  const [formModal, setFormModal] = useState(() => (link.open ? { viaLink: true } : draft ? { subcategory: draft.subcategory ?? undefined } : null)) // null = closed, {} = new, { subcategory } = edit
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

  // If the last page is empty after a delete, go to the previous page (adjusted in render, not in an effect)
  const lastPage = Math.max(1, meta?.last_page ?? 1)
  if (meta && rows.length === 0 && page > lastPage) setPage(lastPage)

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
      // The interceptor has already toasted 403/404/409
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
        <h1 className="page-title">Subcategories</h1>
        {can('subcategories.create') && (
          <button onClick={() => setFormModal({})} className="btn btn-primary">
            Add subcategory
          </button>
        )}
      </div>

      <div className="card">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <input
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            maxLength={100}
            placeholder="Search by subcategory name"
            className="input max-w-sm"
          />
          <SearchSelect
            value={categoryId}
            onChange={(e) => handleCategoryFilter(e.target.value)}
            className="input w-auto"
          >
            <option value="">All categories</option>
            {(categoryOptions?.data ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SearchSelect>
        </div>

        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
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
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">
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
                    <StatusBadge active={s.is_active} />
                  </td>
                  {showActions && (
                    <td className="space-x-3 px-4 py-3 text-right">
                      {can('subcategories.update') && (
                        <button onClick={() => setFormModal({ subcategory: s })} className="link-action">
                          Edit
                        </button>
                      )}
                      {can('subcategories.delete') && (
                        <button onClick={() => setDeleteTarget(s)} className="link-danger">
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
          initial={formModal.viaLink ? link.prefill : undefined}
          onClose={(created) => {
            setFormModal(null)
            if (formModal.viaLink) link.finish(created)
          }}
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