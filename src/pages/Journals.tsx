import { FormEvent, useEffect, useState } from 'react'
import { Link, useHistory, useLocation } from 'react-router-dom'
import Layout from '../components/Layout'
import { Empty, Pager } from '../components/PortalBits'
import { DIR_PAGE, DirParams, DirRow, Facets, feeText, getCategories, getDirectory, getFacets, METRIC_LABELS, metricText, NOT_AN_INDEX } from '../lib/portal'

const KEYS = ['q', 'category', 'indexing', 'open_access', 'fee', 'has_if', 'has_cs', 'status', 'frequency', 'sort'] as const
const readView = (): 'table' | 'cards' => { try { return localStorage.getItem('journalView') === 'table' ? 'table' : 'cards' } catch { return 'cards' } }

function Tags({ names }: { names: string[] }) {
  if (!names.length) return <span className="muted">No verified indexing</span>
  return <>{names.map(n => <span key={n} className="tag" title={NOT_AN_INDEX.includes(n.toLowerCase()) ? 'Registration / discoverability service, not a selective index' : 'Verified indexing record'}>{n}</span>)}</>
}

function JournalCard({ j }: { j: DirRow }) {
  const metrics: [string, number | null][] = [['impact_factor', j.impact_factor], ['citescore', j.citescore], ['first_decision_days', j.first_decision_days], ['acceptance_to_publication_days', j.acceptance_to_publication_days]]
  return (
    <article className="card pt-jcard">
      <header>
        <img src={j.logo_url || '/logo-journal.jpg'} alt={`${j.title} logo`} loading="lazy"/>
        <div>
          <h3><Link to={`/journals/${j.slug}`}>{j.title}</Link></h3>
          <p className="pt-meta"><span className="tag">{j.open_access ? 'Open access' : 'Subscription'}</span>
            {j.operating_status !== 'active' && <span className="tag">{j.operating_status}</span>}
            <span>{j.article_count} article{j.article_count === 1 ? '' : 's'}</span>{j.launched_year && <span>Since {j.launched_year}</span>}</p>
        </div>
      </header>
      <dl className="pt-metrics">{metrics.map(([k, v]) => <div key={k}><dt>{METRIC_LABELS[k]}</dt><dd>{metricText(k, v)}</dd></div>)}</dl>
      <dl className="pt-facts">
        <dt>ISSN</dt><dd>{[j.issn_print && `${j.issn_print} (print)`, j.issn_online && `${j.issn_online} (online)`].filter(Boolean).join(' · ') || '—'}</dd>
        <dt>Editor-in-Chief</dt><dd>{j.editor_in_chief ?? '—'}</dd>
        <dt>Publisher</dt><dd>{j.publisher ?? '—'}</dd>
        <dt>Subject</dt><dd>{j.category_name ?? j.subject_area ?? '—'}</dd>
        <dt>Peer review</dt><dd>{j.peer_review_model ?? '—'}</dd>
        <dt>Frequency</dt><dd>{j.frequency ?? '—'}</dd>
        <dt>APC</dt><dd>{feeText(j.apc_min, j.apc_max, j.apc_currency)}</dd>
        <dt>Avg. review time</dt><dd>{metricText('average_review_days', j.average_review_days)}</dd>
        <dt>Indexed in</dt><dd><Tags names={j.indexing}/></dd>
      </dl>
      {j.aims_excerpt && <p className="pt-abs">{j.aims_excerpt}{j.aims_excerpt.length >= 280 ? '…' : ''}</p>}
      <p className="pt-actions"><Link to={`/journals/${j.slug}`} className="btn gold sm">View Journal<span className="sr">: {j.title}</span></Link>
        {j.operating_status === 'active' && <Link to={`/submit?journal=${j.id}`} className="btn ghost sm">Submit manuscript</Link>}</p>
    </article>)
}

function JournalTable({ rows }: { rows: DirRow[] }) {
  return (
    <div className="tscroll"><table className="pt-rtable"><thead><tr>
      <th>Journal</th><th>ISSN</th><th>Subject</th><th>Access</th><th>Impact Factor</th><th>CiteScore</th><th>First decision</th><th>APC</th><th>Indexed in</th><th>Articles</th><th><span className="sr">Actions</span></th></tr></thead><tbody>
      {rows.map(j => (<tr key={j.id}>
        <td data-label="Journal"><Link to={`/journals/${j.slug}`} className="lnk">{j.title}</Link><br/><small className="muted">{j.frequency ?? ''}{j.launched_year ? ` · since ${j.launched_year}` : ''}</small></td>
        <td data-label="ISSN">{j.issn_print || j.issn_online || '—'}</td><td data-label="Subject">{j.category_name ?? j.subject_area ?? '—'}</td>
        <td data-label="Access">{j.open_access ? 'Open access' : 'Subscription'}</td>
        <td data-label="Impact Factor">{metricText('impact_factor', j.impact_factor)}</td><td data-label="CiteScore">{metricText('citescore', j.citescore)}</td>
        <td data-label="First decision">{metricText('first_decision_days', j.first_decision_days)}</td>
        <td data-label="APC">{feeText(j.apc_min, j.apc_max, j.apc_currency)}</td><td data-label="Indexed in"><Tags names={j.indexing}/></td>
        <td data-label="Articles">{j.article_count}</td>
        <td><Link to={`/journals/${j.slug}`} className="btn gold sm">View<span className="sr"> {j.title}</span></Link></td></tr>))}
    </tbody></table></div>)
}

export default function Journals() {
  const loc = useLocation(); const history = useHistory(); const sp = new URLSearchParams(loc.search)
  const page = Number(sp.get('page') ?? 1) || 1
  const [view, setView] = useState<'table' | 'cards'>(readView)
  const [rows, setRows] = useState<DirRow[]>([]); const [total, setTotal] = useState(0); const [busy, setBusy] = useState(true); const [err, setErr] = useState('')
  const [facets, setFacets] = useState<Facets | null>(null); const [cats, setCats] = useState<{ id: string; name: string }[]>([])
  const [form, setForm] = useState<Record<string, string>>({}); const [filtersOpen, setFiltersOpen] = useState(false)
  const [open, setOpen] = useState({ browse: false, index: false })

  useEffect(() => { getFacets().then(setFacets); getCategories().then(setCats) }, [])
  useEffect(() => {
    const f: Record<string, string> = {}; KEYS.forEach(k => { f[k] = sp.get(k) ?? '' }); setForm(f)
    const p: DirParams = { page }; KEYS.forEach(k => { const v = sp.get(k); if (v) (p as Record<string, unknown>)[k] = k === 'has_if' || k === 'has_cs' ? v === '1' : v })
    setBusy(true); setErr('')
    getDirectory(p).then(r => { setRows(r.rows); setTotal(r.total); setErr(r.error ?? ''); setBusy(false) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.search])

  const push = (next: Record<string, string>, pg = 1) => {
    const u = new URLSearchParams(); Object.entries(next).forEach(([k, v]) => { if (v) u.set(k, v) }); if (pg > 1) u.set('page', String(pg))
    history.push(`/journals${u.toString() ? `?${u}` : ''}`)
  }
  const current = () => Object.fromEntries(KEYS.map(k => [k, sp.get(k) ?? '']))
  const setField = (k: string) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })
  const submit = (e: FormEvent) => { e.preventDefault(); push(form) }
  const chooseView = (v: 'table' | 'cards') => { setView(v); try { localStorage.setItem('journalView', v) } catch { /* ignore */ } }
  const filterKeys = KEYS.filter(k => k !== 'q' && k !== 'sort' && sp.get(k) && !(k === 'status' && sp.get(k) === 'active'))
  const label: Record<string, string> = { category: 'Subject', indexing: 'Indexing', open_access: 'Access', fee: 'Fee', has_if: 'Has Impact Factor', has_cs: 'Has CiteScore', status: 'Status', frequency: 'Frequency' }
  const valText = (k: string) => k === 'category' ? cats.find(c => c.id === sp.get(k))?.name ?? '' : k === 'open_access' ? (sp.get(k) === 'true' ? 'Open access' : 'Subscription')
    : k === 'has_if' || k === 'has_cs' ? 'Yes' : sp.get(k)!

  return (<Layout><section className="wrap page">
    <header className="pt-dirhead">
      <h1>Scientific Journals</h1>
      <p className="pt-count" role="status">{facets ? <><b>{facets.total_active}</b> active journal{facets.total_active === 1 ? '' : 's'}</> : 'Loading journals…'}</p>
      <p className="lead">Discover, compare and choose the right journal for your manuscript, then go straight to submission.</p>
    </header>

    <aside className="pt-publish card" aria-labelledby="pw-h">
      <div><h2 id="pw-h">Publish with Us</h2>
        <p>Find the right journal for your manuscript with our journal recommendation tool. It compares your title, abstract and keywords with each journal's scope, and ranks by subject relevance, not by impact factor.</p></div>
      <Link to="/journal-finder" className="btn gold">Explore</Link>
    </aside>

    <div className="pt-browse">
      <section className="pt-acc"><button type="button" className="jn-head" aria-expanded={open.browse} aria-controls="b-cats" onClick={() => setOpen({ ...open, browse: !open.browse })}>
        <span>Browse Journals</span><span className="jn-chev" aria-hidden="true">{open.browse ? '−' : '+'}</span></button>
        <ul id="b-cats" hidden={!open.browse} className="pt-linklist">{facets?.categories.map(c => (
          <li key={c.id}><button type="button" className={`chip ${sp.get('category') === c.id ? 'on' : ''}`} aria-pressed={sp.get('category') === c.id}
            onClick={() => push({ ...current(), category: sp.get('category') === c.id ? '' : c.id })}>{c.name} <span className="pt-n">{c.count}</span></button></li>))}</ul></section>
      <section className="pt-acc"><button type="button" className="jn-head" aria-expanded={open.index} aria-controls="b-idx" onClick={() => setOpen({ ...open, index: !open.index })}>
        <span>Browse by Indexing</span><span className="jn-chev" aria-hidden="true">{open.index ? '−' : '+'}</span></button>
        <div id="b-idx" hidden={!open.index}>
          {facets && facets.indexing.length ? <ul className="pt-linklist">{facets.indexing.map(i => (
            <li key={i.name}><button type="button" className={`chip ${sp.get('indexing')?.toLowerCase() === i.name.toLowerCase() ? 'on' : ''}`} aria-pressed={sp.get('indexing')?.toLowerCase() === i.name.toLowerCase()}
              onClick={() => push({ ...current(), indexing: sp.get('indexing')?.toLowerCase() === i.name.toLowerCase() ? '' : i.name })}>{i.name} <span className="pt-n">{i.count}</span></button></li>))}</ul>
            : <p className="muted">No journal has a verified indexing record yet.</p>}
          <p className="muted pt-note">Only verified, current records for each journal are counted. Crossref registration and Google Scholar discoverability are not the same as selective indexing such as Scopus or Web of Science.</p></div></section>
    </div>

    <section aria-labelledby="aj-h">
      <div className="pt-headrow"><h2 id="aj-h">Active Journals</h2>
        <div className="tabs" role="group" aria-label="View">
          <button type="button" className={view === 'table' ? 'on' : ''} aria-pressed={view === 'table'} onClick={() => chooseView('table')}>Table view</button>
          <button type="button" className={view === 'cards' ? 'on' : ''} aria-pressed={view === 'cards'} onClick={() => chooseView('cards')}>Card view</button></div></div>

      <form className="pt-searchform" role="search" onSubmit={submit}>
        <div className="pt-search">
          <label className="sr" htmlFor="dir-q">Search by journal name</label>
          <input id="dir-q" type="search" value={form.q ?? ''} onChange={setField('q')} placeholder="Search by journal name"/>
          <button className="btn gold">Search</button>
          <button type="button" className="btn ghost" aria-expanded={filtersOpen} aria-controls="dir-filters" onClick={() => setFiltersOpen(!filtersOpen)}>Filters</button>
        </div>
        <p className="muted pt-hint">Also searches ISSN, subject area, discipline and journal keywords.</p>
        {filtersOpen && (<fieldset id="dir-filters" className="pt-adv-grid"><legend>Advanced filters</legend>
          <label>Subject area<select value={form.category ?? ''} onChange={setField('category')}><option value="">All subject areas</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Indexing<select value={form.indexing ?? ''} onChange={setField('indexing')}><option value="">Any (verified)</option>{facets?.indexing.map(i => <option key={i.name}>{i.name}</option>)}</select></label>
          <label>Open access<select value={form.open_access ?? ''} onChange={setField('open_access')}><option value="">Any</option><option value="true">Open access</option><option value="false">Subscription</option></select></label>
          <label>Publication fee<select value={form.fee ?? ''} onChange={setField('fee')}><option value="">Any</option><option value="free">Free to publish</option><option value="paid">Charges an APC</option></select></label>
          <label>Impact Factor<select value={form.has_if ?? ''} onChange={setField('has_if')}><option value="">Any</option><option value="1">Has a verified Impact Factor</option></select></label>
          <label>CiteScore<select value={form.has_cs ?? ''} onChange={setField('has_cs')}><option value="">Any</option><option value="1">Has a verified CiteScore</option></select></label>
          <label>Journal status<select value={form.status ?? ''} onChange={setField('status')}><option value="">Active (default)</option><option value="inactive">Inactive</option><option value="discontinued">Discontinued</option></select></label>
          <label>Publication frequency<select value={form.frequency ?? ''} onChange={setField('frequency')}><option value="">Any</option>{facets?.frequencies.map(f => <option key={f}>{f}</option>)}</select></label>
          <div className="pt-adv-actions"><button className="btn gold">Apply Filters</button>
            <button type="button" className="btn ghost" onClick={() => { setForm({}); push({}) }}>Clear Filters</button></div></fieldset>)}
      </form>

      <div className="pt-resbar">
        <p role="status">{busy ? 'Loading…' : `${total} journal${total === 1 ? '' : 's'}`}</p>
        <label className="pt-sort">Sort by<select value={sp.get('sort') ?? 'name'} onChange={e => push({ ...current(), sort: e.target.value })}>
          <option value="name">Name</option><option value="newest">Newest</option><option value="articles">Most articles</option><option value="impact">Impact Factor</option></select></label>
      </div>
      {filterKeys.length > 0 && <p className="pt-chips">{filterKeys.map(k => (
        <button key={k} type="button" className="chip on" aria-label={`Remove filter ${label[k]}`} onClick={() => push({ ...current(), [k]: '' })}>{label[k]}: {valText(k)} ✕</button>))}</p>}

      {err && <p role="alert">Journals could not be loaded: {err}. <button type="button" className="linkbtn lnk" onClick={() => history.go(0)}>Try again</button></p>}
      {busy ? <p role="status" className="muted">Loading journals…</p>
        : rows.length === 0 && !err ? <Empty>No journals match your search. <button type="button" className="linkbtn lnk" onClick={() => { setForm({}); push({}) }}>Clear search and filters</button></Empty>
        : view === 'table' ? <JournalTable rows={rows}/> : <div className="pt-jgrid">{rows.map(j => <JournalCard key={j.id} j={j}/>)}</div>}
      <Pager page={page} total={total} size={DIR_PAGE} onPage={p => push(current(), p)}/>
    </section>
  </section></Layout>)
}
