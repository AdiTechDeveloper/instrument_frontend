import { useSelector } from 'react-redux'

export default function usePermission() {
  const user = useSelector((state) => state.auth.user)
  const permissions = user?.permissions ?? []

  const can = (permission) => permissions.includes(permission)

  return { can }
}