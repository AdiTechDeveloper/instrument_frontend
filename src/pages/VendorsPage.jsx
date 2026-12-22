import { useState } from 'react'
import toast from 'react-hot-toast'
import usePermission from '../hooks/usePermission'
import { useCreateLink } from '../hooks/useAddNew'
import useDebounce from '../hooks/useDebounce'
import { useDeleteVendorMutation, useGetVendorsQuery } from '../../features/vendors/vendorsApi'
import Pagination from '../componenets/ui/Pagination'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import StatusBadge from '../componenets/ui/StatusBadge'
import VendorFormModal from '../componenets/vendors/VendorFormModal'

const PER_PAGE = 15

export default function VendorsPage() {
  const { can } = usePermission()
  // Real name, contact and GSTIN only with this permission (the backend does not send them to others either)
  const canSeeIdentity = can('vendors.view_identity')

  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('alias_name')
  const [direction, setDirection] = useState('asc')
  const [page, setPage] = useState(1)
  // Opened from another form's "+ Add new" (?new=1&for=...): the Add form opens straight away
  const link = useCreateLink('vendors.create')
  const [formModal, setFormModal] = useState(() => (link.open ? { viaLink: true } : null)) // null = closed, {} = new, { vendor } = edit
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteVendor, { isLoading: isDeleting }] = useDeleteVendorMutation()

  const debouncedSearch = useDebounce(search, 400)

  const { data, isLoading, isFetching, isError, refetch } = useGetVendorsQuery({
    page,
    per_page: PER_PAGE,
    sort,
    direction,
    search: debouncedSearch || undefined,
  })

  const rows = data?.data ?? []
  const meta = data?.meta

  // If every row on the last page is deleted, go to the previous page
  // (adjusted in render, not in an effect)
  const lastPage = Math.max(1, meta?.last_page ?? 1)
  if (meta && rows.length === 0 && page > lastPage) setPage(lastPage)

  const handleDelete = async () => {
    try {
      await deleteVendor(deleteTarget.id).unwrap()
      toast.success('Vendor deleted.')
    } catch {
      // The interceptor has already shown the error toast
    } finally {
      setDeleteTarget(null)
    }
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

  const arrow = (field) => (sort === field ? (direction === 'asc' ? ' ↑' : ' ↓') : '')
  const showActions = can('vendors.update') || can('vendors.delete')
  const colCount = (canSeeIdentity ? 7 : 2) + (showActions ? 1 : 0)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Repair vendors</h1>
          {!canSeeIdentity && (
            <p className="mt-1 text-sm text-slate-500">Vendors are shown by alias. Real details are hidden.</p>
          )}
        </div>
        {can('vendors.create') && (
          <button onClick={() => setFormModal({})} className="btn btn-primary">
            Add vendor
          </button>
        )}
      </div>

      <div className="card">
        <div className="border-b p-4">
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            maxLength={100}
            placeholder={canSeeIdentity ? 'Search by alias, name, contact, phone or GSTIN' : 'Search by alias'}
            className="input max-w-sm"
          />
        </div>

        <div className="overflow-x-auto">
          <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="cursor-pointer px-4 py-3" onClick={() => toggleSort('alias_name')}>
                  Alias{arrow('alias_name')}
                </th>
                {canSeeIdentity && (
                  <>
                    <th className="cursor-pointer px-4 py-3" onClick={() => toggleSort('name')}>
                      Real name{arrow('name')}
                    </th>
                    <th className="px-4 py-3">Contact person</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">City</th>
                    <th className="px-4 py-3">GSTIN</th>
                  </>
                )}
                <th className="px-4 py-3">Status</th>
                {showActions && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>

            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={colCount} className="px-4 py-8 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              )}

              {isError && (
                <tr>
                  <td colSpan={colCount} className="px-4 py-8 text-center">
                    <p className="text-red-600">Could not load vendors.</p>
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">
                      Retry
                    </button>
                  </td>
                </tr>
              )}

              {!isLoading && !isError && rows.length === 0 && (
                <tr>
                  <td colSpan={colCount} className="px-4 py-8 text-center text-gray-500">
                    {debouncedSearch ? 'No vendors match your search.' : 'No vendors yet.'}
                  </td>
                </tr>
              )}

              {rows.map((v) => (
                <tr key={v.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{v.alias_name}</td>
                  {canSeeIdentity && (
                    <>
                      <td className="px-4 py-3">{v.name}</td>
                      <td className="px-4 py-3">{v.contact_person || '-'}</td>
                      <td className="px-4 py-3">{v.phone || '-'}</td>
                      <td className="px-4 py-3">{v.city || '-'}</td>
                      <td className="px-4 py-3 font-mono text-xs">{v.gstin || '-'}</td>
                    </>
                  )}
                  <td className="px-4 py-3">
                    <StatusBadge active={v.is_active} />
                  </td>
                  {showActions && (
                    <td className="space-x-3 px-4 py-3 text-right">
                      {can('vendors.update') && (
                        <button onClick={() => setFormModal({ vendor: v })} className="link-action">
                          Edit
                        </button>
                      )}
                      {can('vendors.delete') && (
                        <button onClick={() => setDeleteTarget(v)} className="link-danger">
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
        <VendorFormModal
          key={formModal.vendor?.id ?? 'new'}
          vendor={formModal.vendor}
          onClose={(created) => {
            setFormModal(null)
            if (formModal.viaLink) link.finish(created)
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete vendor"
          message={`Are you sure you want to delete "${deleteTarget.alias_name}"? This cannot be undone.`}
          loading={isDeleting}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}
