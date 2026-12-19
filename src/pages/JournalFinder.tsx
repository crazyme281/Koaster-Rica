import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import { Empty } from '../components/PortalBits'
import { feeText, getCategories, logClick, logRecommendation, NOT_AN_INDEX, recommend, Rec } from '../lib/portal'

export default function JournalFinder() {
  const [cats, setCats] = useState<{ id: string; name: string }[]>([])
  const [f, setF] = useState({ title: '', abstract: '', keywords: '', category: '' })
  const [res, setRes] = useState<Rec[] | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [logId, setLogId] = useState<string | null>(null)
  useEffect(() => { getCategories().then(setCats) }, [])
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const empty = !f.title.trim() && !f.abstract.trim() && !f.keywords.trim() && !f.category

  async function run(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(''); setRes(null)
    const r = await recommend(f)
    if (r.error) setErr(r.error)
    else {
      setRes(r.rows)
      const terms = new Set(`${f.title} ${f.abstract} ${f.keywords}`.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 3)).size
      setLogId(await logRecommendation(f.category, terms, r.rows))
    }
    setBusy(false)
  }

  return (<Layout><section className="wrap page"><h1>Publish with Us</h1>
    <p className="lead">Tell us about your manuscript and we will recommend the journals whose scope fits it best.</p>
    <form onSubmit={run} className="pt-finder">
      <label>Manuscript title<input value={f.title} onChange={set('title')}/></label>
      <label>Abstract or summary<textarea rows={6} value={f.abstract} onChange={set('abstract')}/></label>
      <label>Keywords (comma separated)<input value={f.keywords} onChange={set('keywords')}/></label>
      <label>Research discipline<select value={f.category} onChange={set('category')}><option value="">Not sure / any</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <button className="btn gold" disabled={empty || busy}>{busy ? 'Analysing…' : 'Recommend journals'}</button>
      <p className="muted">Recommendations compare your wording with each journal's aims, scope and published subjects. Impact factor is never used, so the best subject match comes first. Your manuscript text is not stored.</p>
    </form>

    <div aria-live="polite">
      {err && <p role="alert">Recommendations could not be loaded: {err}</p>}
      {res && <h2 className="sp">Recommended journals</h2>}
      {res && res.length === 0 && <Empty>No journal's scope matched your description. Try broader keywords or choose a discipline.</Empty>}
      {res?.map(r => (
        <article key={r.id} className="card pt-journal pt-rec">
          <img src={r.logo_url || '/logo-journal.jpg'} alt={`${r.title} logo`} loading="lazy"/>
          <div>
            <p className="pt-match" aria-label={`${r.match_pct} percent match`}><b>{r.match_pct}%</b> match
              <span className="pt-bar" aria-hidden="true"><span style={{ width: `${r.match_pct}%` }}/></span></p>
            <h3><Link to={`/journals/${r.slug}`}>{r.title}</Link></h3>
            <p className="muted">{r.category_name ?? r.subject_area}{r.frequency ? ` · ${r.frequency}` : ''} · {r.open_access ? 'Open access' : 'Subscription'}</p>
            {r.aims_excerpt && <p><b>Scope:</b> {r.aims_excerpt}{r.aims_excerpt.length >= 300 ? '…' : ''}</p>}
            <p><b>Why this journal:</b> {r.matched_terms.length ? `its scope covers ${r.matched_terms.length} of your terms (${r.matched_terms.join(', ')})` : 'it belongs to the discipline you selected'}{f.category && cats.find(c => c.id === f.category)?.name === r.category_name ? '; same discipline as selected' : ''}.</p>
            <p><b>Indexing:</b> {r.indexing.length ? r.indexing.map(n => <span key={n} className="tag" title={NOT_AN_INDEX.includes(n.toLowerCase()) ? 'Discoverability / registration service' : 'Verified indexing record'}>{n}</span>) : <span className="muted">No verified indexing records yet</span>}
              {' '}· <b>Publication fee:</b> {feeText(r.apc_min, r.apc_max, r.apc_currency)}</p>
            <p className="pt-actions">
              <Link to={`/journals/${r.slug}/instructions-for-authors`} className="btn ghost sm">{r.has_guidelines ? 'Submission guidelines' : 'Author guidelines'}</Link>
              {r.website_url && <a className="btn ghost sm" href={r.website_url} target="_blank" rel="noreferrer">Journal website</a>}
              <Link to={`/submit?journal=${r.id}`} className="btn gold sm" onClick={() => logClick(logId, r.id)}>Submit manuscript<span className="sr"> to {r.title}</span></Link></p>
          </div></article>))}
    </div>
  </section></Layout>)
}
