import { createContext, ReactNode, useContext, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import Layout from './Layout'
import { getJournalBySlug, Journal } from '../lib/portal'

const JournalCtx = createContext<Journal | null>(null)
export const useJournal = () => useContext(JournalCtx) as Journal

type Item = [path: string, label: string]
type Group = { id: string; label: string; items: Item[] }

const groups: Group[] = [
  { id: 'info', label: 'Journal Information', items: [
    ['', 'Journal Home'], ['/aims-and-scope', 'Aims & Scope'], ['/indexing', 'Indexing & Archiving'],
    ['/instructions-for-authors', 'Instructions for Authors'], ['/apc', 'Article Processing Charge'],
    ['/metrics', 'Journal Metrics'], ['/statistics', 'Statistics'], ['/news', 'News & Conferences'], ['/history', 'History'],
    ['/awards', 'Awards'], ['/editorial-board', 'Journal Boards & Contact'], ['/ethics', 'Publication Ethics']] },
  { id: 'articles', label: 'Articles', items: [
    ['/articles?list=latest', 'Latest Articles'], ['/articles?list=viewed', 'Most Viewed Articles'],
    ['/articles?list=downloaded', 'Most Downloaded Articles'], ['/articles?list=cited', 'Most Cited Articles'],
    ['/articles?list=review', 'Review Articles'], ['/articles?list=research', 'Research Articles'],
    ['/articles?list=accepted', 'Accepted Articles'], ['/articles?list=special', 'Special Issue Articles']] },
  { id: 'sections', label: 'Sections & Collections', items: [['/sections', 'Sections'], ['/collections', 'Collections']] },
  { id: 'archive', label: 'Volumes & Issues', items: [['/archive', 'Journal Archive']] },
  { id: 'policies', label: 'Publishing Policies', items: [['/policies', 'Publishing Policies'], ['/editorial-process', 'Editorial Process']] },
]

export default function JournalShell({ children, title, hero }: { children: ReactNode; title: string; hero?: (j: Journal) => ReactNode }) {
  const { slug } = useParams<{ slug: string }>()
  const loc = useLocation()
  const [j, setJ] = useState<Journal | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading')
  const [mobile, setMobile] = useState(false)
  const [open, setOpen] = useState<Record<string, boolean>>({})

  useEffect(() => {
    setState('loading')
    getJournalBySlug(slug).then(x => { setJ(x); setState(x ? 'ok' : 'missing') })
  }, [slug])

  const base = `/journals/${slug}`
  const params = new URLSearchParams(loc.search)
  const isActive = ([p]: Item) => {
    const [path, query] = p.split('?')
    if (loc.pathname !== base + path) return false
    if (!query) return true
    const want = new URLSearchParams(query).get('list')
    return (params.get('list') ?? 'latest') === want
  }
  const groupHasActive = (g: Group) => g.items.some(isActive)
  const isOpen = (g: Group) => open[g.id] ?? groupHasActive(g)

  if (state === 'loading') return <Layout><section className="wrap page"><p role="status">Loading journal…</p></section></Layout>
  if (state === 'missing' || !j) return (
    <Layout><section className="wrap page"><h1>Journal not found</h1>
      <p>This journal does not exist or is not published yet.</p><Link to="/journals" className="btn gold">Browse journals</Link></section></Layout>)

  const issn = [j.issn_print && `ISSN ${j.issn_print} (print)`, j.issn_online && `ISSN ${j.issn_online} (online)`].filter(Boolean).join(' · ')

  return (
    <Layout>
      <JournalCtx.Provider value={j}>
        {hero ? hero(j) : <div className="jn-banner"><div className="wrap">
          <small>{j.status !== 'published' ? 'Preview (not published) · ' : ''}{j.subject_area ?? 'Journal'}</small>
          <h1><Link to={base}>{j.title}</Link></h1>
          {issn && <p className="muted">{issn}</p>}
        </div></div>}
        <div className="wrap jn-layout">
          <aside className="jn-side" aria-label={`${j.title} menu`}>
            <button type="button" className="btn ghost sm jn-toggle" aria-expanded={mobile} aria-controls="jn-menu" onClick={() => setMobile(!mobile)}>
              {mobile ? 'Hide journal menu' : 'Journal menu'}
            </button>
            <nav id="jn-menu" className={mobile ? 'open' : ''}>
              {j.operating_status === 'active' && <Link to={`/submit?journal=${j.id}`} className="btn gold sm jn-submit" onClick={() => setMobile(false)}>Submit Manuscript</Link>}
              <h2 className="jn-menu-title">Journal Menu</h2>
              {groups.map(g => (
                <div key={g.id} className="jn-group">
                  <button type="button" className="jn-head" aria-expanded={isOpen(g)} aria-controls={`jn-${g.id}`}
                    onClick={() => setOpen({ ...open, [g.id]: !isOpen(g) })}>
                    <span>{g.label}</span><span className="jn-chev" aria-hidden="true">{isOpen(g) ? '−' : '+'}</span>
                  </button>
                  <ul id={`jn-${g.id}`} hidden={!isOpen(g)}>
                    {g.items.map(it => (
                      <li key={it[0]}>
                        <Link to={base + it[0]} className={isActive(it) ? 'on' : ''} aria-current={isActive(it) ? 'page' : undefined}
                          onClick={() => setMobile(false)}>{it[1]}</Link>
                      </li>))}
                  </ul>
                </div>))}
            </nav>
          </aside>
          <section className="jn-main" aria-labelledby="jn-page-title">
            <h2 id="jn-page-title" className="jn-title">{title}</h2>
            {children}
          </section>
        </div>
      </JournalCtx.Provider>
    </Layout>
  )
}
