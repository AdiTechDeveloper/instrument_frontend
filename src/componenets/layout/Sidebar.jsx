import { NavLink } from 'react-router-dom'
import { navItems } from '../../config/navItems'
import usePermission from '../../hooks/usePermission'

export default function Sidebar({ open, onClose }) {
  const { can } = usePermission()

  // Sirf wahi items jinki permission user ke paas hai
  const items = navItems.filter((item) => !item.permission || can(item.permission))

  return (
    <>
      {/* Mobile par bahar click karne se band ho */}
      {open && (
        <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={onClose} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 transform bg-gray-900 text-gray-100 transition-transform md:static md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 text-lg font-semibold">Instrument Manager</div>

        <nav className="space-y-1 px-3">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                `block rounded px-3 py-2 text-sm ${
                  isActive ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-800'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  )
}