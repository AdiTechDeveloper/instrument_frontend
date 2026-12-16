import { useSelector } from 'react-redux'

export default function usePermission() {
  const user = useSelector((state) => state.auth.user)
  const permissions = user?.permissions ?? []

  // can('units.view') or can(['units.view', 'stock.view']) -> true if any one is held
  const can = (permission) =>
    Array.isArray(permission) ? permission.some((p) => permissions.includes(p)) : permissions.includes(permission)

  // Things like the AI assistant are for the super admin only (a role, not a permission)
  const isSuperAdmin = user?.role === 'super-admin'

  return { can, isSuperAdmin }
}
