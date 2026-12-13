import { useSelector } from 'react-redux'

export default function usePermission() {
  const user = useSelector((state) => state.auth.user)
  const permissions = user?.permissions ?? []

  // can('units.view') ya can(['units.view', 'stock.view']) -> koi bhi ek ho to true
  const can = (permission) =>
    Array.isArray(permission) ? permission.some((p) => permissions.includes(p)) : permissions.includes(permission)

  return { can }
}
