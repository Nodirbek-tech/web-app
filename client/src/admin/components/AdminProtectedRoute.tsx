import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAdminAuthStore } from '../stores/admin-auth.store'

export function AdminProtectedRoute() {
  const { isAuthenticated } = useAdminAuthStore()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />
  }

  return <Outlet />
}
