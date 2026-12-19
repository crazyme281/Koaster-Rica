import { ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'

type M = {
  id: string
  title_en: string
  status: string
  submitted_at: string
}

type A = {
  id: string
  status: string
  due_date: string | null
  manuscript: {
    id: string
    title_en: string
  } | null
}

const label = (s: string) => s.replace(/_/g, ' ')

const formatDate = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

const icons = {
  total: (
    <Icon>
      <path d="M21 3L3 11l7 3 3 7z" />
      <path d="M10 14L21 3" />
    </Icon>
  ),
  review: (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icon>
  ),
  accepted: (
    <Icon>
      <path d="M5 13l4 4L19 7" />
    </Icon>
  ),
  published: (
    <Icon>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </Icon>
  )
}

function EmptyArt() {
  return (
    <svg viewBox="0 0 120 90" aria-hidden="true">
      <circle cx="60" cy="48" r="34" fill="#eaf0fb" />
      <rect x="34" y="34" width="52" height="36" rx="5" fill="#2f6fd0" />
      <rect x="44" y="22" width="32" height="28" rx="3" fill="#fff" stroke="#c9d5ec" />
      <path
        d="M50 30h20M50 36h20M50 42h11"
        stroke="#9fb2d6"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M34 44h52v26a5 5 0 01-5 5H39a5 5 0 01-5-5z" fill="#0f2a5c" />
    </svg>
  )
}

function StatusTag({ status }: { status: string }) {
  return (
    <span className={`tag status-${status}`}>
      {label(status)}
    </span>
  )
}

function ManuscriptTable({
  rows,
  empty
}: {
  rows: M[]
  empty: string
}) {
  return (
    <div className="dashboard-table-wrap">
      <table className="dashboard-table">
        <thead>
          <tr>
            <th>Manuscript title</th>
            <th>Status</th>
            <th>Date submitted</th>
          </tr>
        </thead>

        <tbody>
          {rows.length ? (
            rows.map(manuscript => (
              <tr key={manuscript.id}>
                <td className="manuscript-title">
                  <Link to={`/manuscripts/${manuscript.id}`}>
                    {manuscript.title_en}
                  </Link>
                </td>
                <td>
                  <StatusTag status={manuscript.status} />
                </td>
                <td className="date-cell">
                  {formatDate(manuscript.submitted_at)}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={3}>
                <div className="dashboard-empty">
                  <EmptyArt />
                  <p>{empty}</p>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export default function Dashboard() {
  const { user, roles, profile } = useAuth()
  const staff = roles.includes('editor') || roles.includes('admin')

  const [mine, setMine] = useState<M[]>([])
  const [all, setAll] = useState<M[]>([])
  const [assigned, setAssigned] = useState<A[]>([])
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    if (!user) return

    ;(async () => {
      const m = await supabase
        .from('manuscripts')
        .select('id,title_en,status,submitted_at')
        .eq('author_id', user.id)
        .order('submitted_at', { ascending: false })

      if (m.error) {
        setErr(m.error.message)
      } else {
        setMine(m.data as M[])
      }

      if (staff) {
        const a = await supabase
          .from('manuscripts')
          .select('id,title_en,status,submitted_at')
          .order('submitted_at', { ascending: false })
          .limit(100)

        if (!a.error) setAll(a.data as M[])
      }

      if (roles.includes('reviewer')) {
        const r = await supabase
          .from('reviewer_assignments')
          .select('id,status,due_date,manuscript:manuscripts(id,title_en)')
          .eq('reviewer_id', user.id)

        if (!r.error) setAssigned(r.data as unknown as A[])
      }
    })()
  }, [user, staff, roles])

  const statuses = Array.from(new Set(all.map(m => m.status)))
  const shown = filter === 'all' ? all : all.filter(m => m.status === filter)

  const count = (test: (status: string) => boolean) =>
    mine.filter(m => test(m.status)).length

  const stats = [
    {
      key: 'total',
      label: 'Total submissions',
      value: mine.length,
      detail: 'Your manuscripts',
      icon: icons.total
    },
    {
      key: 'review',
      label: 'In review',
      value: count(status =>
        ['initial_screening', 'under_review', 'revision_required'].includes(status)
      ),
      detail: 'Currently being processed',
      icon: icons.review
    },
    {
      key: 'accepted',
      label: 'Accepted',
      value: count(status => status === 'accepted'),
      detail: 'Accepted manuscripts',
      icon: icons.accepted
    },
    {
      key: 'published',
      label: 'Published',
      value: count(status => status === 'published'),
      detail: 'Published manuscripts',
      icon: icons.published
    }
  ]

  return (
    <section className="dashboard wrap">

      {/* Dashboard introduction (banner card) */}
      <header className="dashboard-heading">
        <div className="dashboard-welcome">
          <span className="dashboard-eyebrow">
            KOASTAL RICA · WORKSPACE
          </span>

          <h1>
            Welcome back, <em>{profile?.full_name || 'there'}.</em>
          </h1>

          <p>
            Keep track of your manuscripts and editorial activity
            from one place.
          </p>

          <div className="dashboard-roles">
            {roles.map(role => (
              <span key={role} className="role-pill">
                {label(role)}
              </span>
            ))}
          </div>
        </div>

        <div className="dashboard-actions">
          <Link to="/submit" className="dashboard-primary-action">
            <span>＋</span>
            Submit manuscript
          </Link>

          <Link to="/profile" className="dashboard-secondary-action">
            View profile
            <span>↗</span>
          </Link>
        </div>
      </header>

      {err && (
        <div className="dashboard-error" role="alert">
          <strong>Unable to load your submissions.</strong>
          <span>{err}</span>
        </div>
      )}

      {/* Submission statistics */}
      <section className="dashboard-stat-section">
        <div className="dashboard-section-heading">
          <div>
            <span className="dashboard-eyebrow">OVERVIEW</span>
            <h2>Your submissions</h2>
          </div>
          <span className="dashboard-section-note">
            Submission summary
          </span>
        </div>

        <div className="dashboard-stats">
          {stats.map(stat => (
            <article
              className={`dashboard-stat stat-${stat.key}`}
              key={stat.key}
            >
              <span className="dashboard-stat-icon" aria-hidden="true">
                {stat.icon}
              </span>

              <div>
                <span className="dashboard-stat-label">{stat.label}</span>
                <strong>{stat.value}</strong>
                <small>{stat.detail}</small>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Author submissions */}
      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div>
            <span className="dashboard-eyebrow">AUTHOR ACTIVITY</span>
            <h2>My submissions</h2>
            <p>Manuscripts submitted through your account.</p>
          </div>

          <Link to="/submit" className="dashboard-text-link">
            New submission <span>→</span>
          </Link>
        </div>

        <div className="dashboard-panel">
          <ManuscriptTable
            rows={mine}
            empty="You haven't submitted any manuscripts yet."
          />
        </div>
      </section>

      {/* Reviewer assignments */}
      {roles.includes('reviewer') && (
        <section className="dashboard-section">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">REVIEW ACTIVITY</span>
              <h2>Assigned to me</h2>
              <p>Manuscripts assigned to you for review.</p>
            </div>

            <span className="dashboard-count">
              {assigned.length} assignment{assigned.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="dashboard-panel">
            <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Manuscript</th>
                    <th>Status</th>
                    <th>Due date</th>
                  </tr>
                </thead>

                <tbody>
                  {assigned.length ? (
                    assigned.map(assignment => (
                      <tr key={assignment.id}>
                        <td className="manuscript-title">
                          {assignment.manuscript ? (
                            <Link to={`/manuscripts/${assignment.manuscript.id}`}>
                              {assignment.manuscript.title_en}
                            </Link>
                          ) : (
                            'Manuscript unavailable'
                          )}
                        </td>
                        <td>
                          <StatusTag status={assignment.status} />
                        </td>
                        <td className="date-cell">
                          {assignment.due_date
                            ? formatDate(assignment.due_date)
                            : '—'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3}>
                        <div className="dashboard-empty">
                          <EmptyArt />
                          <p>No manuscripts have been assigned to you yet.</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Editorial staff overview */}
      {staff && (
        <section className="dashboard-section">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">EDITORIAL OVERVIEW</span>
              <h2>All manuscripts</h2>
              <p>The latest manuscripts available in the editorial system.</p>
            </div>

            <span className="dashboard-count">
              {shown.length === all.length
                ? `${all.length} loaded`
                : `${shown.length} of ${all.length} shown`}
            </span>
          </div>

          {statuses.length > 1 && (
            <div className="dashboard-filters" role="group" aria-label="Filter by status">
              {['all', ...statuses].map(s => (
                <button
                  key={s}
                  type="button"
                  className={filter === s ? 'chip on' : 'chip'}
                  onClick={() => setFilter(s)}
                >
                  {s === 'all' ? 'All' : label(s)}
                </button>
              ))}
            </div>
          )}

          <div className="dashboard-panel">
            <ManuscriptTable
              rows={shown}
              empty="There are no manuscripts in the system yet."
            />
          </div>
        </section>
      )}

      <footer className="dashboard-footer">
        <span>Koastal Rica International Multilingual Journal</span>
        <span>Editorial workspace</span>
      </footer>

    </section>
  )
}