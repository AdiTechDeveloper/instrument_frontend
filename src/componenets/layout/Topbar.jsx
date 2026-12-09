import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { baseApi } from '../../../features/api/baseApi'


export default function Topbar({ onMenuClick }) {
  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth.user)
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  // Dropdown ke bahar click karo to band ho jaye
  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const initial = user.name?.charAt(0).toUpperCase()

  const handleLogout = async () => {
  await dispatch(logout())
  dispatch(baseApi.util.resetApiState())
}

  return (
    <header className="flex items-center justify-between border-b bg-white px-4 py-3">
      <button onClick={onMenuClick} className="rounded p-2 md:hidden" aria-label="Open menu">
        ☰
      </button>
      <div className="hidden md:block" />

      <div className="relative" ref={ref}>
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 font-semibold text-white"
        >
          {initial}
        </button>

        {open && (
          <div className="absolute right-0 z-50 mt-2 w-72 rounded-lg border bg-white shadow-lg">
            <div className="space-y-1 border-b p-4 text-sm">
              <p className="font-semibold">{user.name}</p>
              <p className="text-gray-600">{user.email}</p>
              {user.phone && <p className="text-gray-600">{user.phone}</p>}
              <p className="text-gray-600">Role: {user.role}</p>
              {user.last_login_at && (
                <p className="text-xs text-gray-400">
                  Last login: {new Date(user.last_login_at).toLocaleString()}
                </p>
              )}
            </div>

            <div className="p-2 text-sm">
              <Link
                to="/profile"
                onClick={() => setOpen(false)}
                className="block rounded px-3 py-2 hover:bg-gray-100"
              >
                Edit profile
              </Link>
              <Link
                to="/change-password"
                onClick={() => setOpen(false)}
                className="block rounded px-3 py-2 hover:bg-gray-100"
              >
                Change password
              </Link>
              <button
                onClick={handleLogout}
                className="block w-full rounded px-3 py-2 text-left text-red-600 hover:bg-gray-100"
              >
                Logout
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}