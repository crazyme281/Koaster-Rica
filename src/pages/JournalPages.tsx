import { useEffect, useMemo, useState } from 'react'
import { Link, useHistory, useLocation, useParams } from 'react-router-dom'
import JournalShell, { useJournal } from '../components/JournalShell'
import { ArticleCard, Empty, Pager, Prose } from '../components/PortalBits'
import { NewsCard } from './News'
import { StageList } from './EditorialProcess'
import {
  Apc, ArticleHit, Award, Collection, COLLECTION_KINDS, compact, feeText, fmtDate, fmtMoney, getByJournal, getNews, getStats, IndexRec,
  IssueRow, Member, MEMBER_ROLES, Metric, METRIC_LABELS, metricText, NewsItem, NOT_AN_INDEX, PAGE_SIZE, searchArticles, Section, Stats } from '../lib/portal'
import { supabase } from '../lib/supabase'


/* ---------------------------------------------------------------- Journal profile overview */
function Profile() {
  const j = useJournal(); const [m, setM] = useState<Metric[]>([]); const [ix, setIx] = useState<IndexRec[]>([]); const [apc, setApc] = useState<Apc[]>([]); const [eic, setEic] = useState<Member | null>(null); const [n, setN] = useState(0)
  useEffect(() => {
    getByJournal<Metric>('journal_metrics', j.id, 'metric').then(setM)
    getByJournal<IndexRec>('indexing_records', j.id, 'organization', q => q.eq('coverage_status', 'current')).then(setIx)
    getByJournal<Apc>('journal_apc', j.id, 'fee').then(setApc)
    getByJournal<Member>('editorial_members', j.id, 'position', q => q.eq('role', 'editor_in_chief')).then(r => setEic(r[0] ?? null))
    supabase.from('articles').select('id', { count: 'exact', head: true }).eq('journal_id', j.id).then(r => setN(r.count ?? 0))
  }, [j.id])
  const mv = (k: string) => m.find(x => x.metric === k)?.value ?? null
  const fees = apc.length ? feeText(Math.min(...apc.map(a => Number(a.fee))), Math.max(...apc.map(a => Number(a.fee))), apc[0].currency) : 'Not published'
  return (<>
    <div className="pt-profile-actions">
      {j.operating_status === 'active' ? <Link to={`/submit?journal=${j.id}`} className="btn gold">Submit Manuscript</Link> : <span className="tag">{j.operating_status}: not accepting submissions</span>}
      {j.website_url && <a className="btn ghost" href={j.website_url} target="_blank" rel="noreferrer">Journal website</a>}
    </div>
    <h3 className="sp">Journal overview</h3>
    <dl className="pt-facts">
      {(j.issn_print || j.issn_online) && <><dt>ISSN</dt><dd>{[j.issn_print && `${j.issn_print} (print)`, j.issn_online && `${j.issn_online} (online)`].filter(Boolean).join(' · ')}</dd></>}
      {eic && <><dt>Editor-in-Chief</dt><dd>{[eic.academic_title, eic.full_name].filter(Boolean).join(' ')}</dd></>}
      {j.publisher && <><dt>Publisher</dt><dd>{j.publisher}</dd></>}
      {j.launched_year && <><dt>Launched</dt><dd>{j.launched_year}</dd></>}
      <dt>Published articles</dt><dd>{n}</dd>
      {j.peer_review_model && <><dt>Peer review</dt><dd>{j.peer_review_model}</dd></>}
      {j.frequency && <><dt>Frequency</dt><dd>{j.frequency}</dd></>}
      <dt>Access</dt><dd>{j.open_access ? 'Open access' : 'Subscription'}</dd>
      <dt>Publication fees</dt><dd>{fees} <Link className="lnk" to={`/journals/${j.slug}/apc`}>Details</Link></dd>
      <dt>Indexed in</dt><dd>{ix.length ? ix.map(r => <span key={r.id} className="tag">{r.organization}</span>) : <span className="muted">No verified indexing records yet</span>}
        {' '}<Link className="lnk" to={`/journals/${j.slug}/indexing`}>Details</Link></dd>
    </dl>
    {m.length > 0 && <><h3 className="sp">Journal metrics</h3>
      <dl className="pt-metrics">{['impact_factor', 'citescore', 'first_decision_days', 'acceptance_to_publication_days'].map(k => <div key={k}><dt>{METRIC_LABELS[k]}</dt><dd>{metricText(k, mv(k))}</dd></div>)}</dl>
      <p><Link className="lnk" to={`/journals/${j.slug}/metrics`}>Sources and verification dates</Link></p></>}
  </>)
}

/* ---------------------------------------------------------------- Journal Home (keeps the original home content) */
function HomeBody() {
  const j = useJournal(); const [issues, setIssues] = useState<IssueRow[]>([]); const [feat, setFeat] = useState<ArticleHit[]>([])
  useEffect(() => {
    getByJournal<IssueRow>('issues', j.id, 'year', q => q.eq('status', 'published').order('year', { ascending: false }).order('volume', { ascending: false }).limit(3)).then(setIssues)
    searchArticles({ journal: j.id, sort: 'newest' }, 3).then(r => setFeat(r.rows))
  }, [j.id])
  const hl = j.highlights ?? []
  return (<>
    <Profile/>
    {hl.length > 0 && <div className="grid">{hl.map(h => <article key={h.title} className="card"><span className="ico" aria-hidden="true">{h.icon}</span><h3>{h.title}</h3><p>{h.text}</p></article>)}</div>}
    <h2 className="sp">About {j.abbreviation ?? j.title}</h2>
    <Prose text={j.description} />
    <Prose text={(j.aims_scope ?? '').split(/\n{2,}/)[0]} />
    <p><Link to={`/journals/${j.slug}/aims-and-scope`} className="lnk">Read the full aims &amp; scope</Link></p>
    <h2 className="sp">Recent issues</h2>
    {issues.length ? <div className="grid">{issues.map(i => <Link key={i.id} to={`/journals/${j.slug}/articles?volume=${i.volume}&issue=${i.number}`} className="card"><small>Vol. {i.volume}, No. {i.number}</small><h3>{i.title_en}</h3><p>{i.year}</p></Link>)}</div>
      : <Empty>Issues will appear here once the first one is published.</Empty>}
    <h2 className="sp">Featured publications</h2>
    {feat.length ? feat.map(a => <ArticleCard key={a.id} a={a} showJournal={false}/>) : <Empty>Featured articles will appear here once the first issue is published.</Empty>}
    <p className="row"><Link to="/submit" className="btn gold">Submit Your Work</Link><Link to={`/journals/${j.slug}/archive`} className="btn ghost">Explore Issues</Link></p>
  </>)
}
export const JournalHome = () => (
  <JournalShell title="Journal Home" hero={j => (
    <section className="hero">
      <div className="logo-mark" aria-hidden="true"><img src={j.logo_url || '/koaster-logo.jpg'} alt="" loading="eager"/></div>
      <div className="wrap hero-in">
        <span className="pill">Open for submissions</span>
        <h1>{j.tagline || j.title}</h1>
        {j.tagline && <p className="lead">{j.description}</p>}
        <div className="row"><Link to="/submit" className="btn gold">Submit Your Work</Link><Link to={`/journals/${j.slug}/archive`} className="btn ghost">Explore Issues</Link></div>
      </div></section>)}><HomeBody/></JournalShell>)

/* ---------------------------------------------------------------- Information pages */
const Aims = () => { const j = useJournal(); return (<>
  <Prose text={j.aims_scope} empty="The aims and scope have not been published yet."/>
  <dl className="pt-facts">
    {j.subject_area && <><dt>Subject area</dt><dd>{j.subject_area}</dd></>}
    {j.frequency && <><dt>Publication frequency</dt><dd>{j.frequency}</dd></>}
    <dt>Access</dt><dd>{j.open_access ? 'Open access' : 'Subscription'}</dd>
    {j.abbreviation && <><dt>Abbreviation</dt><dd>{j.abbreviation}</dd></>}
  </dl></>) }
export const AimsPage = () => <JournalShell title="Aims & Scope"><Aims/></JournalShell>

function Records({ title, rows, empty }: { title: string; rows: IndexRec[]; empty: string }) {
  return (<><h3 className="sp">{title}</h3>{rows.length ? <div className="tscroll"><table><thead><tr><th>Organisation</th><th>Status</th><th>Coverage</th><th>Verified</th><th>Link</th></tr></thead><tbody>
    {rows.map(r => <tr key={r.id}><td>{r.organization ?? r.service}</td><td><span className="tag">{r.coverage_status}</span></td>
      <td>{r.coverage_start ? fmtDate(r.coverage_start) : '—'}{r.coverage_end ? ` – ${fmtDate(r.coverage_end)}` : r.coverage_start ? ' – present' : ''}</td>
      <td>{fmtDate(r.verified_on)}</td><td>{r.official_url ? <a className="lnk" href={r.official_url} target="_blank" rel="noreferrer">Official record<span className="sr"> for {r.organization ?? r.service}</span></a> : '—'}</td></tr>)}
  </tbody></table></div> : <Empty>{empty}</Empty>}</>)
}
const Indexing = () => { const j = useJournal(); const [a, setA] = useState<IndexRec[]>([]); const [b, setB] = useState<IndexRec[]>([])
  useEffect(() => { getByJournal<IndexRec>('indexing_records', j.id, 'verified_on').then(setA); getByJournal<IndexRec>('archiving_records', j.id, 'verified_on').then(setB) }, [j.id])
  return (<><p className="muted">Only verified records for this journal are listed. Indexing of the publisher or other journals does not imply indexing of this journal.</p>
    <Records title="Indexing services" rows={a} empty="No verified indexing records have been added for this journal yet."/>
    <Records title="Digital archiving" rows={b} empty="No verified digital preservation records have been added for this journal yet."/></>) }
export const IndexingPage = () => <JournalShell title="Indexing & Archiving"><Indexing/></JournalShell>

const Instructions = () => { const j = useJournal(); return (<>
  <Prose text={j.instructions_for_authors} empty="Journal-specific instructions have not been published yet."/>
  {!j.instructions_for_authors && <p><Link to="/guidelines" className="lnk">Read the general author guidelines</Link></p>}
  <p className="row"><Link to="/submit" className="btn gold">Submit a manuscript</Link><Link to="/editorial-process" className="btn ghost">Editorial process</Link></p></>) }
export const InstructionsPage = () => <JournalShell title="Instructions for Authors"><Instructions/></JournalShell>

const ApcBody = () => { const j = useJournal(); const [rows, setRows] = useState<Apc[]>([])
  useEffect(() => { getByJournal<Apc>('journal_apc', j.id, 'article_type').then(setRows) }, [j.id])
  const uniq = (k: 'waiver_policy' | 'discount_policy' | 'payment_instructions') => Array.from(new Set(rows.map(r => r[k]).filter(Boolean) as string[]))
  if (!rows.length) return <Empty>Article processing charges have not been published for this journal.</Empty>
  return (<><div className="tscroll"><table><thead><tr><th>Article type</th><th>Publication fee</th><th>Currency</th></tr></thead><tbody>
    {rows.map(r => <tr key={r.id}><td>{r.article_type}</td><td>{r.fee === 0 ? 'No charge' : fmtMoney(r.fee, r.currency)}</td><td>{r.currency}</td></tr>)}</tbody></table></div>
    {([['waiver_policy', 'Waiver policy'], ['discount_policy', 'Discount policy'], ['payment_instructions', 'Payment instructions']] as const).map(([k, t]) =>
      uniq(k).length > 0 && <section key={k}><h3 className="sp">{t}</h3>{uniq(k).map(x => <Prose key={x} text={x}/>)}</section>)}</>) }
export const ApcPage = () => <JournalShell title="Article Processing Charge"><ApcBody/></JournalShell>

const StatsBody = () => { const j = useJournal(); const [s, setS] = useState<Stats | null | undefined>(undefined)
  useEffect(() => { getStats(j.id).then(setS) }, [j.id])
  if (s === undefined) return <p role="status">Loading…</p>
  if (!s) return <Empty>Statistics are not available right now.</Empty>
  const items: [string, number][] = [['Published articles', s.articles], ['Published issues', s.issues], ['Article views', s.views], ['Article downloads', s.downloads], ['Contributing authors', s.published_authors], ['Editorial board members', s.editorial_members], ['Countries (editorial board)', s.countries]]
  return (<><div className="pt-stats inline">{items.map(([l, v]) => <div key={l}><b>{compact(Number(v))}</b><span>{l}</span></div>)}</div>
    <p className="muted">Figures are calculated from this platform's records. Views and downloads count readers who opened or downloaded an article here. Citation and impact metrics from external indexes are not shown unless verified.</p></>) }
export const StatsPage = () => <JournalShell title="Statistics"><StatsBody/></JournalShell>

const NewsBody = () => { const j = useJournal(); const [n, setN] = useState<NewsItem[]>([]); const [done, setDone] = useState(false)
  useEffect(() => { getNews({ journalId: j.id }).then(r => { setN(r); setDone(true) }) }, [j.id])
  return n.length ? <div className="grid">{n.map(x => <NewsCard key={x.id} n={x}/>)}</div> : <Empty>{done ? 'No news or conferences have been announced for this journal yet.' : 'Loading…'}</Empty> }
export const NewsPage = () => <JournalShell title="News & Conferences"><NewsBody/></JournalShell>

export const HistoryPage = () => <JournalShell title="History"><HistoryBody/></JournalShell>
const HistoryBody = () => { const j = useJournal(); return <Prose text={j.history} empty="The journal's history has not been published yet."/> }

const AwardsBody = () => { const j = useJournal(); const [a, setA] = useState<Award[]>([])
  useEffect(() => { getByJournal<Award>('journal_awards', j.id, 'position').then(setA) }, [j.id])
  return a.length ? <ul className="pt-list">{a.map(x => <li key={x.id}><h3>{x.url ? <a className="lnk" href={x.url} target="_blank" rel="noreferrer">{x.title}</a> : x.title}</h3>
    <p className="muted">{[x.awarding_body, x.year].filter(Boolean).join(' · ')}</p>{x.description && <p>{x.description}</p>}</li>)}</ul> : <Empty>No awards have been recorded for this journal.</Empty> }
export const AwardsPage = () => <JournalShell title="Awards"><AwardsBody/></JournalShell>

const BoardBody = () => { const j = useJournal(); const [m, setM] = useState<Member[]>([])
  useEffect(() => { getByJournal<Member>('editorial_members', j.id, 'position').then(setM) }, [j.id])
  return (<>
    {MEMBER_ROLES.map(([role, label]) => { const rows = m.filter(x => x.role === role); return rows.length ? (
      <section key={role}><h3 className="sp">{label}</h3><div className="pt-people">{rows.map(p => (
        <article key={p.id} className="card pt-person">
          {p.photo_url ? <img src={p.photo_url} alt={`Photo of ${p.full_name}`} loading="lazy"/> : <span className="pt-avatar" aria-hidden="true">{p.full_name.split(/\s+/).slice(0, 2).map(x => x[0]).join('')}</span>}
          <div><h4>{[p.academic_title, p.full_name].filter(Boolean).join(' ')}</h4>
            <p className="muted">{[p.affiliation, p.country].filter(Boolean).join(', ')}</p>
            {p.research_interests && <p><b>Research interests:</b> {p.research_interests}</p>}
            {p.biography && <p>{p.biography}</p>}
            {p.orcid && <p><a className="lnk" href={`https://orcid.org/${p.orcid}`} target="_blank" rel="noreferrer">ORCID {p.orcid}</a></p>}</div></article>))}</div></section>) : null })}
    {m.length === 0 && <Empty>The editorial team has not been published yet.</Empty>}
    <h3 className="sp">Contact</h3>
    <Prose text={j.editorial_office}/>
    {j.contact_email ? <p><a className="lnk" href={`mailto:${j.contact_email}`}>{j.contact_email}</a></p> : <Empty>No contact address has been published.</Empty>}</>) }
export const BoardPage = () => <JournalShell title="Journal Boards & Contact"><BoardBody/></JournalShell>

export const PoliciesPage = () => <JournalShell title="Publishing Policies"><PoliciesBody/></JournalShell>
const PoliciesBody = () => { const j = useJournal(); return <Prose text={j.publishing_policies} empty="Publishing policies have not been published for this journal yet."/> }

/* ---------------------------------------------------------------- Articles */
const LISTS: [string, string][] = [['latest', 'Latest'], ['viewed', 'Most viewed'], ['downloaded', 'Most downloaded'], ['cited', 'Most cited'], ['review', 'Review'], ['research', 'Research'], ['accepted', 'Accepted'], ['special', 'Special issue']]
type Acc = { id: string; title_en: string; title_fr: string | null; abstract_en: string | null; authors_text: string; category: string | null; accepted_at: string | null }

const ArticlesBody = () => {
  const j = useJournal(); const loc = useLocation(); const history = useHistory(); const sp = new URLSearchParams(loc.search)
  const list = sp.get('list') ?? 'latest'; const page = Number(sp.get('page') ?? 1) || 1
  const [rows, setRows] = useState<ArticleHit[]>([]); const [acc, setAcc] = useState<Acc[]>([]); const [total, setTotal] = useState(0); const [busy, setBusy] = useState(true)
  const filterKeys = ['volume', 'issue', 'section', 'collection']
  useEffect(() => {
    setBusy(true)
    if (list === 'accepted') { supabase.rpc('accepted_articles', { p_journal: j.id }).then(({ data }) => { setAcc((data as Acc[]) ?? []); setRows([]); setTotal(0); setBusy(false) }); return }
    setAcc([])
    const sort = { viewed: 'views', downloaded: 'downloads', cited: 'cited' }[list as 'viewed'] ?? 'newest'
    searchArticles({ journal: j.id, sort, type: list === 'review' ? 'review' : list === 'research' ? 'research' : undefined,
      collection_kind: list === 'special' ? 'special_issue' : undefined, volume: sp.get('volume') ?? undefined, issue: sp.get('issue') ?? undefined,
      section: sp.get('section') ?? undefined, collection: sp.get('collection') ?? undefined, page }).then(r => { setRows(r.rows); setTotal(r.total); setBusy(false) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [j.id, loc.search])
  const go = (l: string, p = 1) => history.push(`/journals/${j.slug}/articles?list=${l}${p > 1 ? `&page=${p}` : ''}`)
  const filters = filterKeys.filter(k => sp.get(k))
  return (<>
    <div className="tabs" role="group" aria-label="Article lists">{LISTS.map(([k, l]) => <button key={k} type="button" className={list === k ? 'on' : ''} aria-pressed={list === k} onClick={() => go(k)}>{l}</button>)}</div>
    {filters.length > 0 && <p>Filtered by {filters.map(k => `${k} ${sp.get(k) && k !== 'section' && k !== 'collection' ? sp.get(k) : ''}`.trim()).join(', ')}. <button type="button" className="linkbtn lnk" onClick={() => go(list)}>Clear filters</button></p>}
    {list === 'cited' && !busy && rows.every(r => r.citation_count === 0) && <p className="muted">Citation counts have not been recorded yet, so these are listed by publication date.</p>}
    {busy ? <p role="status">Loading…</p> : list === 'accepted' ? (acc.length ? acc.map(a => (
      <article key={a.id} className="pt-article"><div className="pt-meta"><span className="tag">Accepted</span>{a.category && <span className="tag">{a.category}</span>}{a.accepted_at && <span>Accepted {fmtDate(a.accepted_at)}</span>}</div>
        <h3>{a.title_en}</h3><p className="pt-authors">{a.authors_text}</p>{a.abstract_en && <p className="pt-abs">{a.abstract_en.slice(0, 320)}{a.abstract_en.length > 320 ? '…' : ''}</p>}</article>))
      : <Empty>There are no accepted articles awaiting publication.</Empty>)
      : rows.length ? <>{rows.map(a => <ArticleCard key={a.id} a={a} showJournal={false}/>)}
        <Pager page={page} total={total} size={PAGE_SIZE} onPage={p => go(list, p)}/></> : <Empty>No articles found in this list yet.</Empty>}
  </>)
}
export const ArticlesPage = () => <JournalShell title="Articles"><ArticlesBody/></JournalShell>

/* ---------------------------------------------------------------- Sections & Collections */
const SectionsBody = () => { const j = useJournal(); const [s, setS] = useState<Section[]>([])
  useEffect(() => { getByJournal<Section>('journal_sections', j.id, 'position').then(setS) }, [j.id])
  return s.length ? <div className="grid">{s.map(x => <Link key={x.id} className="card" to={`/journals/${j.slug}/articles?list=latest&section=${x.id}`}><h3>{x.name}</h3><p>{x.description}</p><span className="lnk">View articles</span></Link>)}</div>
    : <Empty>No sections have been defined for this journal.</Empty> }
export const SectionsPage = () => <JournalShell title="Sections"><SectionsBody/></JournalShell>

const CollectionsBody = () => { const j = useJournal(); const [c, setC] = useState<Collection[]>([])
  useEffect(() => { getByJournal<Collection>('journal_collections', j.id, 'created_at', q => q.eq('status', 'published')).then(setC) }, [j.id])
  if (!c.length) return <Empty>No collections or special issues have been published yet.</Empty>
  return (<>{COLLECTION_KINDS.map(([k, l]) => { const rows = c.filter(x => x.kind === k); return rows.length ? (<section key={k}><h3 className="sp">{l}</h3>
    <div className="grid">{rows.map(x => <Link key={x.id} className="card" to={`/journals/${j.slug}/collections/${x.id}`}><h3>{x.title}</h3><p>{x.description}</p>
      {x.deadline && <p><small>Submission deadline: {fmtDate(x.deadline)}</small></p>}</Link>)}</div></section>) : null })}</>) }
export const CollectionsPage = () => <JournalShell title="Collections"><CollectionsBody/></JournalShell>

const CollectionDetail = () => { const j = useJournal(); const { cid } = useParams<{ cid: string }>(); const [c, setC] = useState<Collection | null | undefined>(undefined); const [rows, setRows] = useState<ArticleHit[]>([])
  useEffect(() => { supabase.from('journal_collections').select('*').eq('id', cid).eq('journal_id', j.id).maybeSingle().then(({ data }) => setC((data as Collection) ?? null))
    searchArticles({ journal: j.id, collection: cid, sort: 'newest' }, 50).then(r => setRows(r.rows)) }, [cid, j.id])
  if (c === undefined) return <p role="status">Loading…</p>
  if (!c) return <><p>Collection not found.</p><Link to={`/journals/${j.slug}/collections`} className="lnk">All collections</Link></>
  return (<><h3>{c.title}</h3><Prose text={c.description}/>{c.editorial_info && <><h4>Editorial information</h4><Prose text={c.editorial_info}/></>}
    {c.deadline && <p><b>Submission deadline:</b> {fmtDate(c.deadline)}</p>}
    <h4>Articles</h4>{rows.length ? rows.map(a => <ArticleCard key={a.id} a={a} showJournal={false}/>) : <Empty>No articles have been added to this collection yet.</Empty>}</>) }
export const CollectionDetailPage = () => <JournalShell title="Collection"><CollectionDetail/></JournalShell>

/* ---------------------------------------------------------------- Volumes & Issues */
const ArchiveBody = () => { const j = useJournal(); const [issues, setIssues] = useState<IssueRow[]>([]); const [counts, setCounts] = useState<Record<string, number>>({}); const [year, setYear] = useState(''); const [done, setDone] = useState(false)
  useEffect(() => {
    getByJournal<IssueRow>('issues', j.id, 'year', q => q.eq('status', 'published').order('year', { ascending: false }).order('volume', { ascending: false }).order('number', { ascending: true })).then(r => { setIssues(r); setDone(true) })
    supabase.from('articles').select('issue_id').eq('journal_id', j.id).not('issue_id', 'is', null).then(({ data }) => {
      const m: Record<string, number> = {}; ((data ?? []) as { issue_id: string }[]).forEach(x => { m[x.issue_id] = (m[x.issue_id] ?? 0) + 1 }); setCounts(m) })
  }, [j.id])
  const years = useMemo(() => Array.from(new Set(issues.map(i => i.year))).sort((a, b) => b - a), [issues])
  const vols = useMemo(() => {
    const m = new Map<number, IssueRow[]>(); issues.filter(i => !year || String(i.year) === year).forEach(i => m.set(i.volume, [...(m.get(i.volume) ?? []), i]))
    return Array.from(m.entries()).sort((a, b) => b[0] - a[0])
  }, [issues, year])
  const currentVol = issues.find(i => !i.archived)?.volume
  if (!issues.length) return <Empty>{done ? 'No volumes or issues have been published yet.' : 'Loading…'}</Empty>
  return (<><label className="pt-sort">Browse by year<select value={year} onChange={e => setYear(e.target.value)}><option value="">All years</option>{years.map(y => <option key={y}>{y}</option>)}</select></label>
    {vols.map(([v, list]) => (<section key={v} className="pt-vol"><h3>Volume {v} ({list[0].year}){v === currentVol && <span className="tag">Current</span>}{list.every(i => i.archived) && <span className="tag">Archived</span>}</h3>
      <ul className="pt-list">{list.map(i => (<li key={i.id}><Link className="lnk" to={`/journals/${j.slug}/articles?list=latest&volume=${i.volume}&issue=${i.number}`}>Issue {i.number}: {i.title_en}</Link>
        <p className="muted">{i.published_at ? `Published ${fmtDate(i.published_at)} · ` : ''}{counts[i.id] ?? 0} article{(counts[i.id] ?? 0) === 1 ? '' : 's'}</p></li>))}</ul></section>))}</>) }
export const ArchivePage = () => <JournalShell title="Volumes & Issues"><ArchiveBody/></JournalShell>

/* ---------------------------------------------------------------- Metrics, ethics, editorial process */
const MetricsBody = () => { const j = useJournal(); const [m, setM] = useState<Metric[]>([]); const [done, setDone] = useState(false)
  useEffect(() => { getByJournal<Metric>('journal_metrics', j.id, 'metric').then(r => { setM(r); setDone(true) }) }, [j.id])
  if (!m.length) return <Empty>{done ? 'No verified metrics have been published for this journal yet.' : 'Loading…'}</Empty>
  return (<><div className="tscroll"><table><thead><tr><th>Metric</th><th>Value</th><th>Year</th><th>Source</th><th>Verified</th></tr></thead><tbody>
    {m.map(x => <tr key={x.id}><td>{METRIC_LABELS[x.metric] ?? x.metric}</td><td><b>{metricText(x.metric, x.value)}</b></td><td>{x.metric_year ?? '—'}</td>
      <td>{x.source_url ? <a className="lnk" href={x.source_url} target="_blank" rel="noreferrer">{x.source}</a> : x.source}</td><td>{fmtDate(x.verified_on)}</td></tr>)}</tbody></table></div>
    <p className="muted">Every value carries its source and the date it was verified. Values are updated when new information becomes available.</p></>) }
export const MetricsPage = () => <JournalShell title="Journal Metrics"><MetricsBody/></JournalShell>

const EthicsBody = () => { const j = useJournal(); return <Prose text={j.publication_ethics} empty="The publication ethics policy has not been published for this journal yet."/> }
export const EthicsPage = () => <JournalShell title="Publication Ethics"><EthicsBody/></JournalShell>

const ProcessBody = () => { const j = useJournal(); return (<><StageList journalId={j.id}/><p><Link to={`/submit?journal=${j.id}`} className="btn gold">Submit Manuscript</Link></p></>) }
export const JournalProcessPage = () => <JournalShell title="Editorial Process"><ProcessBody/></JournalShell>
