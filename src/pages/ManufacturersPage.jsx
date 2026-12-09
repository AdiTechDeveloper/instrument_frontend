import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useDeleteManufacturerMutation, useGetManufacturersQuery } from '../../features/manufacturers/manufacturersApi'
import Pagination from '../componenets/ui/Pagination'

import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import ManufacturerFormModal from '../componenets/manufacturers/ManufacturerFormModal'



const PER_PAGE = 15

export default function ManufacturersPage() {
    const { can } = usePermission()

    const [search, setSearch] = useState('')
    const [sort, setSort] = useState('name')
    const [direction, setDirection] = useState('asc')
    const [page, setPage] = useState(1)
    const [formModal, setFormModal] = useState(null)      // null = band, {} = naya, {manufacturer} = edit
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [deleteManufacturer, { isLoading: isDeleting }] = useDeleteManufacturerMutation()

    const handleDelete = async () => {
        try {
            await deleteManufacturer(deleteTarget.id).unwrap()
            toast.success('Manufacturer deleted.')
            setDeleteTarget(null)
        } catch {
            // Error ka toast interceptor de chuka hai (jaise 403/404)
            setDeleteTarget(null)
        }
    }

    const debouncedSearch = useDebounce(search, 400)

    const { data, isLoading, isFetching, isError, refetch } = useGetManufacturersQuery({
        page,
        per_page: PER_PAGE,
        sort,
        direction,
        search: debouncedSearch || undefined, // khaali ho to URL mein jaye hi nahi
    })

    const rows = data?.data ?? []
    const meta = data?.meta

    // Akhri page ki sab rows delete ho jayein to pichhle page par jao
    useEffect(() => {
        if (meta && rows.length === 0 && page > 1) setPage(meta.last_page || 1)
    }, [meta, rows.length, page])

    const handleSearch = (value) => {
        setSearch(value)
        setPage(1) // naye search par pehle page se shuru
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
                <h1 className="text-2xl font-semibold">Manufacturers</h1>
                {can('manufacturers.create') && (
                    <button onClick={() => setFormModal({})} className="rounded bg-blue-600 px-4 py-2 text-white">
                        Add manufacturer
                    </button>
                )}
            </div>

            <div className="rounded-lg bg-white shadow">
                <div className="border-b p-4">
                    <input
                        value={search}
                        onChange={(e) => handleSearch(e.target.value)}
                        maxLength={100}
                        placeholder="Search by name, country or contact person"
                        className="w-full max-w-sm rounded border px-3 py-2 text-sm"
                    />
                </div>

                <div className="overflow-x-auto">
                    <table className={`w-full text-left text-sm ${isFetching ? 'opacity-60' : ''}`}>
                        <thead className="bg-gray-50 text-gray-600">
                            <tr>
                                <th className="cursor-pointer px-4 py-3" onClick={() => toggleSort('name')}>
                                    Name{arrow('name')}
                                </th>
                                <th className="cursor-pointer px-4 py-3" onClick={() => toggleSort('country')}>
                                    Country{arrow('country')}
                                </th>
                                <th className="px-4 py-3">Currency</th>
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
                                        <button onClick={refetch} className="mt-2 rounded border px-3 py-1">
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
                                    <td className="px-4 py-3">{m.country}</td>
                                    <td className="px-4 py-3">{m.default_currency}</td>
                                    <td className="px-4 py-3">{m.contact_person || '-'}</td>
                                    <td className="px-4 py-3">{m.phone || '-'}</td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`rounded-full px-2 py-1 text-xs ${m.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'
                                                }`}
                                        >
                                            {m.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    {showActions && (
                                        <td className="space-x-3 px-4 py-3 text-right">
                                            {can('manufacturers.update') && (
                                                <button onClick={() => setFormModal({ manufacturer: m })} className="text-blue-600">
                                                    Edit
                                                </button>
                                            )}
                                            {can('manufacturers.delete') && (
                                                <button onClick={() => setDeleteTarget(m)} className="text-red-600">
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
                    onClose={() => setFormModal(null)}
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