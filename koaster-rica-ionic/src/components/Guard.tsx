
import { ReactNode } from 'react'
import { Redirect } from 'react-router-dom'
import AppLayout from './AppLayout'
import { Role, useAuth } from '../lib/auth'

// Database Row Level Security and workflow functions remain the
// actual security enforcement. This component controls the UI only.
export default function Guard({
  children,
  roles
}: {
  children: ReactNode
  roles?: Role[]
}) {
  const { user, roles: mine, loading } = useAuth()

  if (!loading && !user) return <Redirect to="/login" />

  return (
    <AppLayout>
      {loading ? (
        <p className="wrap page" role="status">Loading…</p>
      ) : roles && !roles.some(r => mine.includes(r)) ? (
        <section className="wrap page">
          <h1>Not authorised</h1>
          <p>Your account does not have access to this page.</p>
        </section>
      ) : (
        children
      )}
    </AppLayout>
  )
}
