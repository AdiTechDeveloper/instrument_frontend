import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useCreateLink, usePeekDraft } from '../hooks/useAddNew'
import useDebounce from '../hooks/useDebounce'
import { useDeleteDoctorMutation, useGetDoctorsQuery } from '../../features/doctors/doctorsApi'
import DoctorFormModal from '../componenets/doctors/DoctorFormModal'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import Pagination from '../componenets/ui/Pagination'
import StatusBadge from '../componenets/ui/StatusBadge'
import { useGetHospitalOptionsQuery } from '../../features/hospitals/hospitalsApi'
import SearchSelect from '../componenets/ui/SearchSelect'


const PER_PAGE = 15
const EMPTY_FILTERS = { search: '', hospital_id: '', is_active: '' }
const selectClass = 'input w-auto'
const MAX_CHIPS = 2

export default function DoctorsPage() {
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
  const link = useCreateLink('doctors.create')
  // Back from creating something for this page's own form: reopen that form as it was
  const draft = usePeekDraft('doctor-form')
  const [formModal, setFormModal] = useState(() => (link.open ? { viaLink: true } : draft ? { doctor: draft.doctor ?? undefined } : null)) // null = closed, {} = new, { doctor } = edit
  const [deleteTarget, setDeleteTarget] = useState(null)

  const debouncedSearch = useDebounce(filters.search, 400)

  const { data: hospitalOptions } = useGetHospitalOptionsQuery()

  const { data, isLoading, isFetching, isError, refetch } = useGetDoctorsQuery({
    page,
    per_page: PER_PAGE,
    sort,
    direction,
    search: debouncedSearch || undefined,
    hospital_id: filters.hospital_id || undefined,
    is_active: filters.is_active || undefined,
  })

  const [deleteDoctor, { isLoading: isDeleting }] = useDeleteDoctorMutation()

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
      await deleteDoctor(deleteTarget.id).unwrap()
      toast.success('Doctor deleted.')
    } catch {
      // The interceptor has already shown the error toast
    } finally {
      setDeleteTarget(null)
    }
  }

  const arrow = (field) => (sort === field ? (direction === 'asc' ? ' ↑' : ' ↓') : '')
  const hasFilters = Object.values(filters).some(Boolean)
  const showActions = can('doctors.update') || can('doctors.delete')
  const colSpan = showActions ? 6 : 5

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Doctors</h1>
        {can('doctors.create') && (
          <button onClick={() => setFormModal({})} className="btn btn-primary">
            Add doctor
          </button>
        )}
      </div>

      <div className="card">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <input
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            maxLength={100}
            placeholder="Search name, speciality, reg. no or phone"
            className="input max-w-xs"
          />

          <SearchSelect
            value={filters.hospital_id}
            onChange={(e) => setFilter('hospital_id', e.target.value)}
            className={selectClass}
          >
            <option value="">All hospitals</option>
            {(hospitalOptions?.data ?? []).map((o) => (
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
                <th
                  className="cursor-pointer whitespace-nowrap px-4 py-3"
                  onClick={() => toggleSort('speciality')}
                >
                  Speciality{arrow('speciality')}
                </th>
                <th className="px-4 py-3">Hospitals</th>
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
                    <p className="text-red-600">Could not load doctors.</p>
                    <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">
                      Retry
                    </button>
                  </td>
                </tr>
              )}

              {!isLoading && !isError && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500">
                    {hasFilters ? 'No doctors match your filters.' : 'No doctors yet.'}
                  </td>
                </tr>
              )}

              {rows.map((d) => {
                const hospitals = d.hospitals ?? []
                return (
                  <tr key={d.id} className="border-t">
                    <td className="px-4 py-3">
                      <div className="font-medium">{d.name}</div>
                      {d.registration_no && (
                        <div className="text-xs text-gray-500">Reg: {d.registration_no}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">{d.speciality || '-'}</td>
                    <td className="px-4 py-3">
                      {hospitals.length === 0 ? (
                        <span className="text-gray-400">Independent</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {hospitals.slice(0, MAX_CHIPS).map((h) => (
                            <span key={h.id} className="rounded bg-gray-100 px-2 py-0.5 text-xs">
                              {h.name}
                            </span>
                          ))}
                          {hospitals.length > MAX_CHIPS && (
                            <span
                              className="rounded bg-gray-100 px-2 py-0.5 text-xs"
                              title={hospitals.map((h) => h.name).join(', ')}
                            >
                              +{hospitals.length - MAX_CHIPS} more
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div>{d.phone || '-'}</div>
                      {d.email && <div className="text-xs text-gray-500">{d.email}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge active={d.is_active} />
                    </td>
                    {showActions && (
                      <td className="space-x-3 whitespace-nowrap px-4 py-3 text-right">
                        {can('doctors.update') && (
                          <button onClick={() => setFormModal({ doctor: d })} className="link-action">
                            Edit
                          </button>
                        )}
                        {can('doctors.delete') && (
                          <button onClick={() => setDeleteTarget(d)} className="link-danger">
                            Delete
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {formModal && (
        <DoctorFormModal
          key={formModal.doctor?.id ?? 'new'}
          doctor={formModal.doctor}
          initial={formModal.viaLink ? link.prefill : undefined}
          onClose={(created) => {
            setFormModal(null)
            if (formModal.viaLink) link.finish(created)
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete doctor"
          message={`Are you sure you want to delete "${deleteTarget.name}"? This cannot be undone.`}
          loading={isDeleting}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}