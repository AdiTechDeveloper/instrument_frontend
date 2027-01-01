import { useState } from 'react'
import Avatar from '../componenets/ui/Avatar'
import { useSelector } from 'react-redux'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import useDebounce from '../hooks/useDebounce'
import { useGetUsersQuery, useSendUserVerificationLinkMutation, useUpdateUserMutation } from '../../features/users/usersApi'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'
import UserFormModal from '../componenets/users/UserFormModal'
import Pagination from '../componenets/ui/Pagination'
import StatusBadge from '../componenets/ui/StatusBadge'
import { permissionLabel } from '../lib/permissions'
import SearchSelect from '../componenets/ui/SearchSelect'


const PER_PAGE = 15
const EMPTY_FILTERS = { search: '', role: '', is_active: '' }

export default function UsersPage() {
  const { can } = usePermission()
  const currentUserId = useSelector((state) => state.auth.user.id)

  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [sort, setSort] = useState('name')
  const [direction, setDirection] = useState('asc')
  const [page, setPage] = useState(1)
  const [formModal, setFormModal] = useState(null)
  const [statusTarget, setStatusTarget] = useState(null)

  const debouncedSearch = useDebounce(filters.search, 400)

  const { data, isLoading, isFetching, isError, refetch } = useGetUsersQuery({
    page,
    per_page: PER_PAGE,
    sort,
    direction,
    search: debouncedSearch || undefined,
    role: filters.role || undefined,
    is_active: filters.is_active || undefined,
  })

  const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation()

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

  const [sendVerificationLink, { isLoading: sendingLink }] = useSendUserVerificationLinkMutation()
  const sendLink = async (u) => {
    try {
      const res = await sendVerificationLink(u.id).unwrap()
      toast.success(res.message)
    } catch (err) {
      // 429 is toasted by the interceptor; 422 (already confirmed, mail failed) is not, as it is meant for forms
      if (err?.status === 422) toast.error(err.data?.message || 'Could not send the link.')
    }
  }

  // Activate / Deactivate: PUT needs the full data, so send the user's current data
  const handleStatusChange = async () => {
    const u = statusTarget
    try {
      await updateUser({
        id: u.id,
        name: u.name,
        username: u.username,
        // Keep a changed email that waits for its link
        email: u.pending_email ?? u.email,
        phone: u.phone,
        password: null,
        is_active: !u.is_active,
        role: u.role,
        extra_permissions: u.extra_permissions ?? [],
      }).unwrap()
      toast.success(u.is_active ? 'User deactivated.' : 'User activated.')
    } catch (err) {
      // The interceptor does not toast 422 (meant for forms), and there is no form here
      if (err?.status === 422) toast.error(err.data?.message || 'Could not update this user.')
    } finally {
      setStatusTarget(null)
    }
  }

  const arrow = (field) => (sort === field ? (direction === 'asc' ? ' ↑' : ' ↓') : '')
  const hasFilters = Object.values(filters).some(Boolean)
  const showActions = can('users.update')
  const colSpan = showActions ? 8 : 7

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Users</h1>
        {can('users.create') && (
          <button onClick={() => setFormModal({})} className="btn btn-primary">
            Add user
          </button>
        )}
      </div>

      <div className="card">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <input
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            maxLength={100}
            placeholder="Search name, username, email or phone"
            className="input max-w-xs"
          />

          <SearchSelect
            value={filters.role}
            onChange={(e) => setFilter('role', e.target.value)}
            className="input w-auto"
          >
            <option value="">All roles</option>
            <option value="admin">Admin</option>
            <option value="staff">Staff</option>
          </SearchSelect>

          <SearchSelect
            value={filters.is_active}
            onChange={(e) => setFilter('is_active', e.target.value)}
            className="input w-auto"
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
                <th className="cursor-pointer px-4 py-3 whitespace-nowrap" onClick={() => toggleSort('name')}>
                  Name{arrow('name')}
                </th>
                <th className="cursor-pointer px-4 py-3 whitespace-nowrap" onClick={() => toggleSort('username')}>
                  Username{arrow('username')}
                </th>
                <th className="cursor-pointer px-4 py-3 whitespace-nowrap" onClick={() => toggleSort('email')}>
                  Email{arrow('email')}
                </th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th
                  className="cursor-pointer px-4 py-3 whitespace-nowrap"
                  onClick={() => toggleSort('last_login_at')}
                >
                  Last login{arrow('last_login_at')}
                </th>
                <th className="px-4 py-3">Phone</th>
                {showActions && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>

            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-slate-500">
                    Loading...
                  </td>
                </tr>
              )}

              {isError && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center">
                    <p className="text-red-600">Could not load users.</p>
                    <button onClick={refetch} className="btn btn-secondary btn-sm mt-2">
                      Retry
                    </button>
                  </td>
                </tr>
              )}

              {!isLoading && !isError && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-slate-500">
                    {hasFilters ? 'No users match your filters.' : 'No users yet.'}
                  </td>
                </tr>
              )}

              {rows.map((u) => {
                const isSelf = u.id === currentUserId
                const locked = isSelf || u.role === 'super-admin' // the backend does not allow changing these
                const extraCount = u.extra_permissions?.length ?? 0

                return (
                  <tr key={u.id} className="border-t">
                    <td className="px-4 py-3 font-medium">
                      <div className="flex items-center gap-2">
                        <Avatar user={u} size="sm" />
                        <div>
                          {u.name}
                          {isSelf && <span className="badge badge-gray ml-2">You</span>}
                          {u.must_change_password && (
                            <span className="badge badge-gray ml-2" title="User has not set their own password yet">
                              Temp password
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{u.username}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {u.email}
                      {!u.email_verified && (
                        <div className="mt-0.5 text-xs text-amber-700" title="The user has not opened the link sent to this email, so cannot sign in yet">
                          Email not confirmed (cannot sign in yet)
                        </div>
                      )}
                      {u.pending_email && (
                        <div className="mt-0.5 text-xs text-amber-700" title="Used once the link sent to it is opened; the current email is used until then">
                          New email waiting: {u.pending_email}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge capitalize ${u.role === 'admin' ? 'badge-purple' : 'badge-blue'}`}>
                        {u.role}
                      </span>
                      {extraCount > 0 && (
                        <span
                          className="badge badge-gray ml-1"
                          title={u.extra_permissions.map(permissionLabel).join(', ')}
                        >
                          +{extraCount} extra
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge active={u.is_active} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {u.last_login_at ? new Date(u.last_login_at).toLocaleString() : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{u.phone || '-'}</td>
                    {showActions && (
                      <td className="space-x-3 px-4 py-3 text-right whitespace-nowrap">
                        {!locked && (
                          <>
                            <button onClick={() => setFormModal({ user: u })} className="link-action">
                              Edit
                            </button>
                            {(!u.email_verified || u.pending_email) && (
                              <button onClick={() => sendLink(u)} disabled={sendingLink} className="link-action">
                                Send link again
                              </button>
                            )}
                            <button
                              onClick={() => setStatusTarget(u)}
                              className={u.is_active ? 'link-danger' : 'link-action'}
                            >
                              {u.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </>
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
        <UserFormModal
          key={formModal.user?.id ?? 'new'}
          user={formModal.user}
          onClose={() => setFormModal(null)}
        />
      )}

      {statusTarget && (
        <ConfirmDialog
          title={statusTarget.is_active ? 'Deactivate user' : 'Activate user'}
          message={
            statusTarget.is_active
              ? `"${statusTarget.name}" will be signed out immediately and cannot sign in until reactivated.`
              : `"${statusTarget.name}" will be able to sign in again.`
          }
          confirmLabel={statusTarget.is_active ? 'Deactivate' : 'Activate'}
          confirmClass={statusTarget.is_active ? 'btn-danger' : 'btn-primary'}
          loadingLabel="Updating..."
          loading={isUpdating}
          onConfirm={handleStatusChange}
          onClose={() => setStatusTarget(null)}
        />
      )}
    </div>
  )
}