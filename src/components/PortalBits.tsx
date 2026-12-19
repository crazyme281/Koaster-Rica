import { Link } from 'react-router-dom'
import { ReactNode } from 'react'
import { ArticleHit, doiUrl, fmtDate, pdfUrl, track } from '../lib/portal'

export function Prose({ text, empty }: { text: string | null | undefined; empty?: string }) {
  const parts = (text ?? '').split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
  if (!parts.length) return empty ? <p className="muted">{empty}</p> : null
  return <div className="prose">{parts.map((p, i) => <p key={i}>{p}</p>)}</div>
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="muted pt-empty">{children}</p>

export function ArticleCard({ a, showJournal = true }: { a: ArticleHit; showJournal?: boolean }) {
  const where = [
    showJournal ? (a.journal_abbr || a.journal_title) : null,
    a.volume != null ? `Vol. ${a.volume}${a.issue_number != null ? `, No. ${a.issue_number}` : ''}${a.issue_year ? ` (${a.issue_year})` : ''}` : null,
  ].filter(Boolean).join(' · ')
  const abs = a.abstract_en ? (a.abstract_en.length > 320 ? `${a.abstract_en.slice(0, 320).trimEnd()}…` : a.abstract_en) : ''
  return (
    <article className="pt-article">
      <div className="pt-meta">
        {a.category && <span className="tag">{a.category}</span>}
        <span className="tag">{a.access_type === 'open' ? 'Open access' : 'Restricted'}</span>
        {where && <span>{where}</span>}
      </div>
      <h3><Link to={`/articles/${a.id}`}>{a.title_en}</Link></h3>
      {a.title_fr && <p className="pt-fr" lang="fr">{a.title_fr}</p>}
      <p className="pt-authors">{a.authors_text}</p>
      {abs && <p className="pt-abs">{abs}</p>}
      <p className="pt-foot">
        <span>{fmtDate(a.published_at)}</span>
        {a.doi && <a className="lnk" href={doiUrl(a.doi)} target="_blank" rel="noreferrer">DOI: {a.doi}</a>}
        <span>{a.view_count} views · {a.download_count} downloads{a.citation_count > 0 ? ` · ${a.citation_count} citations` : ''}</span>
      </p>
      <div className="pt-actions">
        <Link to={`/articles/${a.id}`} className="btn ghost sm">Read article</Link>
        {a.pdf_path && (
          <a className="btn gold sm" href={pdfUrl(a.pdf_path)} target="_blank" rel="noreferrer" onClick={() => track(a.id, 'download')}>
            Download PDF<span className="sr"> of {a.title_en}</span>
          </a>)}
      </div>
    </article>
  )
}

export function Pager({ page, total, size, onPage }: { page: number; total: number; size: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size))
  if (pages <= 1) return null
  const nums: number[] = []
  for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) nums.push(i)
  return (
    <nav className="pt-pager" aria-label="Pagination">
      <button type="button" className="chip" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      {nums.map(n => (
        <button key={n} type="button" className={`chip ${n === page ? 'on' : ''}`} aria-current={n === page ? 'page' : undefined}
          aria-label={`Page ${n}`} onClick={() => onPage(n)}>{n}</button>))}
      <button type="button" className="chip" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      <span className="muted">Page {page} of {pages}</span>
    </nav>
  )
}
