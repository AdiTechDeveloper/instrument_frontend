import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { ChevronDown, KeyRound, LogOut, Menu, Moon, Sparkles, Sun, User } from 'lucide-react'
import { logout } from '../../../features/auth/authSlice'
import { baseApi } from '../../../features/api/baseApi'
import AlertsBell from './AlertsBell'
import BrandLogo from './BrandLogo'
import GlobalSearch from './GlobalSearch'
import Avatar from '../ui/Avatar'
import usePermission from '../../hooks/usePermission'
import { toggleTheme, useTheme } from '../../lib/theme'

export default function Topbar({ onMenuClick, collapsed = false, onToggleCollapse }) {
  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth.user)
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const { isSuperAdmin } = usePermission()
  const dark = useTheme() === 'dark'

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleLogout = async () => {
    await dispatch(logout())
    dispatch(baseApi.util.resetApiState())
  }

  const role = user.role?.replace('-', ' ')
  const itemClass =
    'flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100'

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-white/80 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <button onClick={onMenuClick} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden" aria-label="Open menu">
          <Menu size={20} />
        </button>
        {/* Laptop: sidebar to icons only / back to full */}
        <button
          onClick={onToggleCollapse}
          className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:block"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Show menu names' : 'Show icons only'}
        >
          <Menu size={20} />
        </button>
        <Link to="/" aria-label="Dashboard" className="md:hidden">
          <BrandLogo variant="mark" imgClassName="!h-8 !w-8" />
        </Link>
      </div>

      <div className="flex items-center gap-1 sm:gap-2">
      {isSuperAdmin && (
        <Link
          to="/ai"
          className="rounded-lg p-2 text-violet-600 hover:bg-slate-100"
          aria-label="AI assistant"
          title="AI assistant: ask about your business"
        >
          <Sparkles size={20} />
        </Link>
      )}
      <GlobalSearch />
      <button
        type="button"
        onClick={toggleTheme}
        className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={dark ? 'Light mode' : 'Dark mode'}
      >
        {dark ? <Sun size={20} /> : <Moon size={20} />}
      </button>
      <AlertsBell />
      <div className="relative" ref={ref}>
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-slate-100"
        >
          <Avatar user={user} />
          <span className="hidden text-left leading-tight sm:block">
            <span className="block text-sm font-medium text-slate-900">{user.name}</span>
            <span className="block text-xs text-slate-500 capitalize">{role}</span>
          </span>
          <ChevronDown size={16} className="hidden text-slate-400 sm:block" />
        </button>

        {open && (
          <div className="animate-pop absolute right-0 z-50 mt-2 w-72 rounded-xl border bg-white shadow-lg">
            <div className="space-y-0.5 border-b p-4 text-sm">
              <Avatar user={user} size="lg" className="mb-2" />
              <p className="font-semibold text-slate-900">{user.name}</p>
              <p className="text-slate-600">@{user.username}</p>
              <p className="text-slate-600">{user.email}</p>
              {user.phone && <p className="text-slate-600">{user.phone}</p>}
              <p className="pt-1 text-xs text-slate-500 capitalize">Role: {role}</p>
              {user.last_login_at && (
                <p className="text-xs text-slate-400">
                  Last login: {new Date(user.last_login_at).toLocaleString()}
                </p>
              )}
            </div>

            <div className="p-2">
              <Link to="/profile" onClick={() => setOpen(false)} className={itemClass}>
                <User size={16} /> Edit profile
              </Link>
              <Link to="/change-password" onClick={() => setOpen(false)} className={itemClass}>
                <KeyRound size={16} /> Change password
              </Link>
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
              >
                <LogOut size={16} /> Logout
              </button>
            </div>
          </div>
        )}
      </div>
      </div>
    </header>
  )
}