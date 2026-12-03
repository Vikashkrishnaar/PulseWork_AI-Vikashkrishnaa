import { useEffect, useState } from 'react'
import { api } from '../services/api'

export function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/admin/dashboard')
      .then((response) => setDashboard(response.data.data))
      .catch((requestError) => setError(requestError.response?.data?.message || 'Unable to load admin dashboard.'))
  }, [])

  return (
    <section>
      <h1>Admin Dashboard</h1>
      {error && <p className="auth-error">{error}</p>}
      {dashboard && <p>Signed in as <strong>{dashboard.name}</strong> ({dashboard.role}).</p>}
    </section>
  )
}
