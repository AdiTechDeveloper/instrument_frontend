import { Link, NavLink } from 'react-router-dom'
import BrandLogo from './BrandLogo'
import { navGroups } from '../../config/navItems'
import usePermission from '../../hooks/usePermission'

/**
 * open: drawer on a phone. collapsed: icons only on a laptop (name in a tooltip on hover).
 * The phone drawer always shows everything, even when collapsed on a laptop.
 */
export default function Sidebar({ open, collapsed = false, onClose }) {
  const { can, isSuperAdmin } = usePermission()

  // Only items the user may open (AI: super admin only); hide empty groups
  const groups = navGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => (!i.superAdmin || isSuperAdmin) && (!i.permission || can(i.permission))) }))
    .filter((g) => g.items.length > 0)

  // Narrow only from md: up; these classes do not affect the phone drawer
  const mini = collapsed ? 'md:hidden' : ''

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-sm md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r bg-white transition-[transform,width] duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          collapsed ? 'md:w-[4.5rem]' : ''
        } ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className={`flex h-16 shrink-0 items-center border-b px-5 ${collapsed ? 'md:justify-center md:px-0' : ''}`}>
          <Link to="/" onClick={onClose} aria-label="Dashboard" className="flex items-center">
            <BrandLogo className={mini} />
            {collapsed && <BrandLogo variant="mark" className="hidden md:block" />}
          </Link>
        </div>

        <nav className={`flex-1 space-y-6 overflow-x-hidden overflow-y-auto px-3 py-4 ${collapsed ? 'md:space-y-3 md:px-2' : ''}`}>
          {groups.map((group, i) => (
            <div key={group.title ?? i}>
              {group.title && (
                <p className={`mb-2 px-3 text-xs font-semibold tracking-wider text-slate-400 uppercase ${mini}`}>
                  {group.title}
                </p>
              )}
              {/* Narrow sidebar: no group name, just a thin line */}
              {group.title && collapsed && <div className="mx-2 mb-3 hidden border-t md:block" />}
              <div className="space-y-1">
                {group.items.map(({ to, label, icon: Icon, superAdmin }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    onClick={onClose}
                    title={collapsed ? label : undefined}
                    aria-label={label}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                        collapsed ? 'md:justify-center md:px-0 md:py-2.5' : ''
                      } ${
                        isActive
                          ? 'bg-brand-50 text-brand-700'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <Icon size={18} className={`shrink-0 ${superAdmin ? 'text-violet-600' : ''}`} />
                    <span className={`truncate ${mini}`}>{label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  )
}
