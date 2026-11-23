import { ReactNode } from 'react'
import { Redirect } from 'react-router-dom'
import Layout from './Layout'
import { Role, useAuth } from '../lib/auth'
// UI convenience only: real enforcement is Row Level Security and the workflow functions in the database.
// Always renders one Layout so the Ionic page is never swapped while the session loads (keeps the header nav working).
export default function Guard({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { user, roles: mine, loading } = useAuth()
  if (!loading && !user) return <Redirect to="/login"/>
  return (<Layout>{loading ? <p className="wrap page" role="status">Loading…</p>
    : roles && !roles.some(r => mine.includes(r)) ? <section className="wrap page"><h1>Not authorised</h1><p>Your account does not have access to this page.</p></section>
    : children}</Layout>)
}
