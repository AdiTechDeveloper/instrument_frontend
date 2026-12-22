import { useState } from 'react'
import toast from 'react-hot-toast'
import usePermission from '../hooks/usePermission'
import { useCreateLink } from '../hooks/useAddNew'
import useDebounce from '../hooks/useDebounce'
import { useDeleteManufacturerMutation, useGetManufacturersQuery } from '../../features/manufacturers/manufacturersApi'
import Pagination from '../componenets/ui/Pagination'

import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import StatusBadge from '../componenets/ui/StatusBadge'
import ManufacturerFormModal from '../componenets/manufacturers/ManufacturerFormModal'



const PER_PAGE = 15

export default function ManufacturersPage() {
    const { can } = usePermission()

    const [search, setSearch] = useState('')
    const [sort, setSort] = useState('name')
    const [direction, setDirection] = useState('asc')
    const [page, setPage] = useState(1)
    // Opened from another form's "+ Add new" (?new=1&for=...): the Add form opens straight away
    const link = useCreateLink('manufacturers.create')
    const [formModal, setFormModal] = useState(() => (link.open ? { viaLink: true } : null)) // null = closed, {} = new, { manufacturer } = edit
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [deleteManufacturer, { isLoading: isDeleting }] = useDeleteManufacturerMutation()

    const handleDelete = async () => {
        try {
            await deleteManufacturer(deleteTarget.id).unwrap()
            toast.success('Manufacturer deleted.')
            setDeleteTarget(null)
        } catch {
            // The interceptor has already shown the error toast (e.g. 403/404)
            setDeleteTarget(null)
        }
    }

    const debouncedSearch = useDebounce(search, 400)

    const { data, isLoading, isFetching, isError, refetch } = useGetManufacturersQuery({
        page,
        per_page: PER_PAGE,
        sort,
        direction,
        search: debouncedSearch || undefined, // left out of the URL when empty
    })

    const rows = data?.data ?? []
    const meta = data?.meta

    // If every row on the last page is deleted, go to the previous page
    // (adjusted in render, not in an effect)
    const lastPage = Math.max(1, meta?.last_page ?? 1)
    if (meta && rows.length === 0 && page > lastPage) setPage(lastPage)

    const handleSearch = (value) => {
        setSearch(value)
        setPage(1) // a new search starts from page 1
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
    const showActions = can('manufacturers.update') || can('manufacturers.delete')

    return (
        <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h1 className="page-title">Manufacturers</h1>
                {can('manufacturers.create') && (
                    <button onClick={() => setFormModal({})} className="btn btn-primary">
                        Add manufacturer
                    </button>
                )}
            </div>

            <div className="card">
                <div className="border-b p-4">
                    <input
                        value={search}
                        onChange={(e) => handleSearch(e.target.value)}
                        maxLength={100}
                        placeholder="Search by name, code, country or contact person"
                        className="input max-w-sm"
                    />
                </div>

                <div className="overflow-x-auto">
                    <table className={`data-table ${isFetching ? 'opacity-60' : ''}`}>
                        <thead>
                            <tr>
                                <th className="cursor-pointer px-4 py-3" onClick={() => toggleSort('name')}>
                                    Name{arrow('name')}
                                </th>
                                <th className="cursor-pointer px-4 py-3" onClick={() => toggleSort('short_code')}>
                                    Code{arrow('short_code')}
                                </th>
                                <th className="cursor-pointer px-4 py-3" onClick={() => toggleSort('country')}>
                                    Country{arrow('country')}
                                </th>
                                <th className="px-4 py-3">Contact person</th>
                                <th className="px-4 py-3">Phone</th>
                                <th className="px-4 py-3">Status</th>
                                {showActions && <th className="px-4 py-3 text-right">Actions</th>}
                            </tr>
                        </thead>

                        <tbody>
                            {isLoading && (
                                <tr>
                                    <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                                        Loading...
                                    </td>
                                </tr>
                            )}

                            {isError && (
                                <tr>
                                    <td colSpan={7} className="px-4 py-8 text-center">
                                        <p className="text-red-600">Could not load manufacturers.</p>
                                        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">
                                            Retry
                                        </button>
                                    </td>
                                </tr>
                            )}

                            {!isLoading && !isError && rows.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                                        {debouncedSearch ? 'No manufacturers match your search.' : 'No manufacturers yet.'}
                                    </td>
                                </tr>
                            )}

                            {rows.map((m) => (
                                <tr key={m.id} className="border-t">
                                    <td className="px-4 py-3 font-medium">{m.name}</td>
                                    <td className="px-4 py-3 font-mono text-xs">{m.short_code}</td>
                                    <td className="px-4 py-3">{m.country}</td>
                                    <td className="px-4 py-3">{m.contact_person || '-'}</td>
                                    <td className="px-4 py-3">{m.phone || '-'}</td>
                                    <td className="px-4 py-3">
                                        <StatusBadge active={m.is_active} />
                                    </td>
                                    {showActions && (
                                        <td className="space-x-3 px-4 py-3 text-right">
                                            {can('manufacturers.update') && (
                                                <button onClick={() => setFormModal({ manufacturer: m })} className="link-action">
                                                    Edit
                                                </button>
                                            )}
                                            {can('manufacturers.delete') && (
                                                <button onClick={() => setDeleteTarget(m)} className="link-danger">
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
                <ManufacturerFormModal
                    key={formModal.manufacturer?.id ?? 'new'}
                    manufacturer={formModal.manufacturer}
                    onClose={(created) => {
                      setFormModal(null)
                      if (formModal.viaLink) link.finish(created)
                    }}
                />
            )}

            {deleteTarget && (
                <ConfirmDialog
                    title="Delete manufacturer"
                    message={`Are you sure you want to delete "${deleteTarget.name}"? This cannot be undone.`}
                    loading={isDeleting}
                    onConfirm={handleDelete}
                    onClose={() => setDeleteTarget(null)}
                />
            )}
        </div>
    )
}