import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'

type Manuscript = {
  id: string
  author_id: string
  title_en: string
  title_fr: string
  abstract_en: string
  abstract_fr: string
  keywords: string[]
  language: string
  category: string | null
  cover_letter: string | null
  status: string
  revision_round: number
  declaration_originality: boolean
  declaration_coi: boolean
  coi_details: string | null
  author_consent: boolean
  submitted_at: string
}

type Author = {
  id: string
  full_name: string
  email: string
  affiliation: string | null
  orcid: string | null
  is_corresponding: boolean
}

type FileRow = {
  id: string
  kind: string
  path: string
  original_name: string | null
  size_bytes: number | null
  round: number
}

type History = {
  id: string
  from_status: string | null
  to_status: string
  note: string | null
  created_at: string
}

type Decision = {
  id: string
  decision: string
  comments_to_author: string | null
  created_at: string
}

type Assignment = {
  id: string
  status: string
  due_date: string | null
  round: number
  reviewer: { full_name: string; email: string | null } | null
}

const label = (s: string) => s.replace(/_/g, ' ')

const formatDate = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const formatSize = (n: number | null) =>
  n == null ? '' : n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`

export default function ManuscriptDetail() {
  const { id } = useParams<{ id: string }>()
  const { user, roles } = useAuth()
  const staff = roles.includes('editor') || roles.includes('admin')

  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')
  const [err, setErr] = useState('')
  const [m, setM] = useState<Manuscript | null>(null)
  const [authors, setAuthors] = useState<Author[]>([])
  const [files, setFiles] = useState<FileRow[]>([])
  const [history, setHistory] = useState<History[]>([])
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])

  useEffect(() => {
    let live = true
    setState('loading')
    setErr('')

    ;(async () => {
      const ms = await supabase.from('manuscripts').select('*').eq('id', id).maybeSingle()
      if (!live) return
      if (ms.error) {
        setErr(ms.error.message)
        return setState('missing')
      }
      if (!ms.data) return setState('missing')

      const [a, f, h, d] = await Promise.all([
        supabase.from('manuscript_authors').select('*').eq('manuscript_id', id).order('position'),
        supabase
          .from('manuscript_files')
          .select('id,kind,path,original_name,size_bytes,round')
          .eq('manuscript_id', id)
          .order('created_at'),
        supabase
          .from('manuscript_status_history')
          .select('id,from_status,to_status,note,created_at')
          .eq('manuscript_id', id)
          .order('created_at'),
        supabase
          .from('editorial_decisions')
          .select('id,decision,comments_to_author,created_at')
          .eq('manuscript_id', id)
          .order('created_at')
      ])

      const r = staff
        ? await supabase
            .from('reviewer_assignments')
            .select('id,status,due_date,round,reviewer:profiles!reviewer_id(full_name,email)')
            .eq('manuscript_id', id)
            .order('created_at')
        : null

      if (!live) return
      setM(ms.data as Manuscript)
      setAuthors((a.data ?? []) as Author[])
      setFiles((f.data ?? []) as FileRow[])
      setHistory((h.data ?? []) as History[])
      setDecisions((d.data ?? []) as Decision[])
      setAssignments((r?.data ?? []) as unknown as Assignment[])
      setState('ready')
    })()

    return () => {
      live = false
    }
  }, [id, staff])

  async function openFile(path: string) {
    setErr('')
    const { data, error } = await supabase.storage.from('manuscripts').createSignedUrl(path, 60)
    if (error || !data) return setErr(error?.message ?? 'Could not open the file.')
    window.open(data.signedUrl, '_blank', 'noopener')
  }

  if (state === 'loading') {
    return <p className="wrap page" role="status">Loading…</p>
  }

  if (state === 'missing' || !m) {
    return (
      <section className="wrap page">
        <h1>Manuscript not found</h1>
        <p>{err || 'It may not exist, or your account may not have access to it.'}</p>
        <Link to="/dashboard" className="ms-back">← Back to dashboard</Link>
      </section>
    )
  }

  const isOwner = !!user && m.author_id === user.id
  const full = staff || isOwner

  return (
    <section className="ms wrap">
      <Link to="/dashboard" className="ms-back">← Back to dashboard</Link>

      <header className="ms-head">
        <span className="dashboard-eyebrow">MANUSCRIPT</span>
        <h1>{m.title_en}</h1>
        {m.title_fr && m.title_fr !== m.title_en && <p className="ms-sub">{m.title_fr}</p>}

        <div className="ms-meta">
          <span className={`tag status-${m.status}`}>{label(m.status)}</span>
          {m.revision_round > 0 && <span>Revision round {m.revision_round}</span>}
          <span>Submitted {formatDate(m.submitted_at)}</span>
          <span>{m.language === 'fr' ? 'French' : 'English'}</span>
          {m.category && <span>{m.category}</span>}
        </div>
      </header>

      {err && (
        <div className="dashboard-error" role="alert">
          <span>{err}</span>
        </div>
      )}

      {!full && (
        <p className="ms-note">
          You are viewing this manuscript as a reviewer. Author details are hidden for double-blind review.
        </p>
      )}

      <div className="ms-layout">
        <div className="ms-main">
          <article className="panel">
            <h2>Abstract</h2>
            <div className="ms-two">
              <div>
                <h3>English</h3>
                <p>{m.abstract_en}</p>
              </div>
              <div>
                <h3>Français</h3>
                <p>{m.abstract_fr}</p>
              </div>
            </div>

            {m.keywords.length > 0 && (
              <div className="ms-kw" aria-label="Keywords">
                {m.keywords.map(k => <span key={k}>{k}</span>)}
              </div>
            )}
          </article>

          <article className="panel">
            <h2>Files</h2>
            {files.length ? (
              <ul className="ms-list">
                {files.map(file => (
                  <li key={file.id} className="ms-file">
                    <div>
                      <b>{file.original_name || file.path.split('/').pop()}</b>
                      <small>
                        {label(file.kind)}
                        {file.round > 0 ? ` · round ${file.round}` : ''}
                        {file.size_bytes ? ` · ${formatSize(file.size_bytes)}` : ''}
                      </small>
                    </div>
                    <button type="button" className="chip" onClick={() => openFile(file.path)}>
                      Open
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No files have been uploaded.</p>
            )}
          </article>

          {full && (
            <article className="panel">
              <h2>Authors</h2>
              {authors.length ? (
                <ul className="ms-list">
                  {authors.map(author => (
                    <li key={author.id}>
                      <b>{author.full_name}</b>
                      {author.is_corresponding && <span className="ms-flag">Corresponding</span>}
                      <small>
                        {[author.affiliation, author.email, author.orcid && `ORCID ${author.orcid}`]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No author details recorded.</p>
              )}
            </article>
          )}

          {full && (
            <article className="panel">
              <h2>Cover letter and declarations</h2>
              {m.cover_letter ? <p className="ms-pre">{m.cover_letter}</p> : <p className="muted">No cover letter.</p>}
              <ul className="ms-list ms-checks">
                <li>{m.declaration_originality ? '✓' : '✗'} Work is original and not under review elsewhere</li>
                <li>{m.declaration_coi ? '✓' : '✗'} Conflicts of interest declared</li>
                <li>{m.author_consent ? '✓' : '✗'} All authors consent to this submission</li>
              </ul>
              {m.coi_details && <p className="ms-pre">{m.coi_details}</p>}
            </article>
          )}
        </div>

        <aside className="ms-side">
          {full && (
            <article className="panel">
              <h2>Timeline</h2>
              <ol className="ms-timeline">
                <li>
                  <b>Submitted</b>
                  <span>{formatDate(m.submitted_at)}</span>
                </li>
                {history.map(h => (
                  <li key={h.id}>
                    <b>{h.from_status ? `${label(h.from_status)} → ${label(h.to_status)}` : label(h.to_status)}</b>
                    <span>{formatDate(h.created_at)}</span>
                    {h.note && <p>{h.note}</p>}
                  </li>
                ))}
              </ol>
            </article>
          )}

          {full && decisions.length > 0 && (
            <article className="panel">
              <h2>Editorial decisions</h2>
              <ul className="ms-list">
                {decisions.map(d => (
                  <li key={d.id}>
                    <b>{label(d.decision)}</b>
                    <small>{formatDate(d.created_at)}</small>
                    {d.comments_to_author && <p className="ms-pre">{d.comments_to_author}</p>}
                  </li>
                ))}
              </ul>
            </article>
          )}

          {staff && (
            <article className="panel">
              <h2>Reviewers</h2>
              {assignments.length ? (
                <ul className="ms-list">
                  {assignments.map(a => (
                    <li key={a.id}>
                      <b>{a.reviewer?.full_name || a.reviewer?.email || 'Reviewer'}</b>
                      <span className={`tag status-${a.status}`}>{label(a.status)}</span>
                      <small>
                        Round {a.round}
                        {a.due_date ? ` · due ${formatDate(a.due_date)}` : ''}
                      </small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No reviewers assigned yet.</p>
              )}
            </article>
          )}
        </aside>
      </div>
    </section>
  )
}