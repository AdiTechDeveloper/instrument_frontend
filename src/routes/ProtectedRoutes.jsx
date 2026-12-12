import { useSelector } from 'react-redux'
import { Navigate, Outlet, useLocation } from 'react-router-dom'

export const ProtectedRoutes = () => {
  const user = useSelector((state) => state.auth.user)
  const { pathname } = useLocation()

  if (!user) return <Navigate to="/login" replace />

  // Admin ne password diya hai: jab tak user apna password na rakhe, har page change-password par
  if (user.must_change_password && pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />
  }

  return <Outlet />
}
