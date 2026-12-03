import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export function ProtectedRoute({ adminOnly = false }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="auth-loading">Loading...</div>
  if (!user) return <Navigate to="/login" replace />
  if (adminOnly && user.role !== 'Admin') return <Navigate to="/dashboard" replace />
  return <Outlet />
}
