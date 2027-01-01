import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useCreateLink } from '../hooks/useAddNew'
import useDebounce from '../hooks/useDebounce'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import HospitalFormModal from '../componenets/hospitals/HospitalFormModal'
import Pagination from '../componenets/ui/Pagination'
import StatusBadge from '../componenets/ui/StatusBadge'
import { useGetGstStatesQuery } from '../../features/gst/gstApi'
import { useDeleteHospitalMutation, useGetHospitalsQuery } from '../../features/hospitals/hospitalsApi'
import SearchSelect from '../componenets/ui/SearchSelect'


const PER_PAGE = 15
const EMPTY_FILTERS = { search: '', state_code: '', is_active: '' }
const selectClass = 'input w-auto'

export default function HospitalsPage() {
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
  const link = useCreateLink('hospitals.create')
  const [formModal, setFormModal] = useState(() => (link.open ? { viaLink: true } : null)) // null = closed, {} = new, { hospital } = edit
  const [deleteTarget, setDeleteTarget] = useState(null)

  const debouncedSearch = useDebounce(filters.search, 400)

  const { data: statesData } = useGetGstStatesQuery()
  const stateOptions = useMemo(() => statesData?.data ?? [], [statesData])

  // "24" -> "Gujarat" (to show the state name in the table)
  const stateNames = useMemo(
    () =>
      Object.fromEntries(
        stateOptions.map((s) => [s.value, s.label.replace(/^\d+\s*-\s*/, '')])
      ),
    [stateOptions]
  )

  const { data, isLoading, isFetching, isError, refetch } = useGetHospitalsQuery({
    page,
    per_page: PER_PAGE,
    sort,
    direction,
    search: debouncedSearch || undefined,
    state_code: filters.state_code || undefined,
    is_active: filters.is_active || undefined,
  })

  const [deleteHospital, { isLoading: isDeleting }] = useDeleteHospitalMutation()

  const rows = data?.data ?? []
  const meta = data?.meta

  // If the last page is empty after a delete, go to the previous page (adjusted in render, not in an effect)
  const lastPage = Math.max(1, meta?.last_page ?? 1)
  if (meta && rows.length === 0 && page > lastPage) setPage(lastPage)

  const setFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }))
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
      await deleteHospital(deleteTarget.id).unwrap()
      toast.success('Hospital deleted.')
    } catch {
      // The interceptor has already shown the error toast
    } finally {
      setDeleteTarget(null)
    }
  }

  const arrow = (field) => (sort === field ? (direction === 'asc' ? ' ↑' : ' ↓') : '')
  const hasFilters = Object.values(filters).some(Boolean)
  const showActions = can('hospitals.update') || can('hospitals.delete')
  const colSpan = showActions ? 5 : 4

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Hospitals</h1>
        {can('hospitals.create') && (
          <button onClick={() => setFormModal({})} className="btn btn-primary">
            Add hospital
          </button>
        )}
      </div>

      <div className="card">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <input
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            maxLength={100}
            placeholder="Search name, city, GSTIN or contact"
            className="input max-w-xs"
          />

          <SearchSelect
            value={filters.state_code}
            onChange={(e) => setFilter('state_code', e.target.value)}
            className={selectClass}
          >
            <option value="">All states</option>
            {stateOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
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
                <th className="cursor-pointer whitespace-nowrap px-4 py-3" onClick={() => toggleSort('city')}>
                  City / State{arrow('city')}
                </th>
                <th className="px-4 py-3">Contact</th>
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
                    <p className="text-red-600">Could not load hospitals.</p>
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">
                      Retry
                    </button>
                  </td>
                </tr>
              )}

              {!isLoading && !isError && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">
                    {hasFilters ? 'No hospitals match your filters.' : 'No hospitals yet.'}
                  </td>
                </tr>
              )}

              {rows.map((h) => (
                <tr key={h.id} className="border-t">
                  <td className="px-4 py-3">
                    <div className="font-medium">{h.name}</div>
                    {h.gstin && <div className="text-xs text-gray-500">GSTIN: {h.gstin}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div>{h.city}</div>
                    <div className="text-xs text-gray-500">
                      {stateNames[h.state_code] ?? h.state_code}
                      {h.pincode ? ` · ${h.pincode}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div>{h.contact_person || '-'}</div>
                    {h.phone && <div className="text-xs text-gray-500">{h.phone}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge active={h.is_active} />
                  </td>
                  {showActions && (
                    <td className="space-x-3 whitespace-nowrap px-4 py-3 text-right">
                      {can('hospitals.update') && (
                        <button onClick={() => setFormModal({ hospital: h })} className="link-action">
                          Edit
                        </button>
                      )}
                      {can('hospitals.delete') && (
                        <button onClick={() => setDeleteTarget(h)} className="link-danger">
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
        <HospitalFormModal
          key={formModal.hospital?.id ?? 'new'}
          hospital={formModal.hospital}
          onClose={(created) => {
            setFormModal(null)
            if (formModal.viaLink) link.finish(created)
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete hospital"
          message={`Are you sure you want to delete "${deleteTarget.name}"? This cannot be undone.`}
          loading={isDeleting}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}