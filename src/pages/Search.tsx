import { FormEvent, useEffect, useMemo, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import Layout from '../components/Layout'
import { ArticleCard, Empty, Pager } from '../components/PortalBits'
import { ArticleHit, getJournals, Journal, PAGE_SIZE, searchArticles, SearchParams } from '../lib/portal'
import { supabase } from '../lib/supabase'

const KEYS = ['q', 'journal', 'type', 'author', 'keyword', 'from', 'to', 'volume', 'issue', 'doi', 'subject', 'access', 'sort'] as const
const LABELS: Record<string, string> = { q: 'Search', journal: 'Journal', type: 'Type', author: 'Author', keyword: 'Keyword', from: 'From', to: 'To', volume: 'Volume', issue: 'Issue', doi: 'DOI', subject: 'Subject', access: 'Access' }

export default function Search({ advanced = false }: { advanced?: boolean }) {
  const loc = useLocation(); const history = useHistory()
  const sp = new URLSearchParams(loc.search)
  const params: SearchParams = { page: Number(sp.get('page') ?? 1) || 1 }
  KEYS.forEach(k => { const v = sp.get(k); if (v) (params as Record<string, string>)[k] = v })

  const [form, setForm] = useState<Record<string, string>>({})
  const [showAdv, setShowAdv] = useState(advanced)
  const [rows, setRows] = useState<ArticleHit[]>([]); const [total, setTotal] = useState(0)
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const [journals, setJournals] = useState<Journal[]>([]); const [types, setTypes] = useState<string[]>([])

  useEffect(() => { setShowAdv(advanced) }, [advanced])
  useEffect(() => {
    getJournals().then(setJournals)
    supabase.from('articles').select('category').not('category', 'is', null).then(({ data }) =>
      setTypes(Array.from(new Set(((data ?? []) as { category: string }[]).map(x => x.category))).sort()))
  }, [])
  useEffect(() => {
    const f: Record<string, string> = {}; KEYS.forEach(k => { f[k] = sp.get(k) ?? '' }); setForm(f)
    setBusy(true); setErr('')
    searchArticles(params).then(r => { setRows(r.rows); setTotal(r.total); setErr(r.error ?? ''); setBusy(false) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.search])

  const subjects = useMemo(() => Array.from(new Set(journals.map(j => j.subject_area).filter(Boolean) as string[])).sort(), [journals])
  const push = (next: Record<string, string>, page = 1) => {
    const u = new URLSearchParams(); Object.entries(next).forEach(([k, v]) => { if (v) u.set(k, v) }); if (page > 1) u.set('page', String(page))
    history.push(`${loc.pathname}?${u.toString()}`)
  }
  const set = (k: string) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })
  const submit = (e: FormEvent) => { e.preventDefault(); push(form) }
  const active = KEYS.filter(k => k !== 'sort' && sp.get(k))
  const journalName = (id: string) => journals.find(j => j.id === id)?.title ?? id

  return (<Layout><section className="wrap page"><h1>{showAdv ? 'Advanced Search' : 'Search Articles'}</h1>
    <form className="pt-searchform" role="search" onSubmit={submit}>
      <div className="pt-search">
        <label className="sr" htmlFor="s-q">Search for articles</label>
        <input id="s-q" type="search" value={form.q ?? ''} onChange={set('q')} placeholder="Search for articles..."/>
        <button className="btn gold">Search</button>
      </div>
      <button type="button" className="linkbtn lnk" aria-expanded={showAdv} onClick={() => setShowAdv(!showAdv)}>{showAdv ? 'Hide advanced search' : 'Advanced Search'}</button>
      {showAdv && (<fieldset className="pt-adv-grid"><legend>Combine any filters</legend>
        <label>Journal<select value={form.journal ?? ''} onChange={set('journal')}><option value="">Any journal</option>{journals.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
        <label>Article type<select value={form.type ?? ''} onChange={set('type')}><option value="">Any type</option>{types.map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Subject area<select value={form.subject ?? ''} onChange={set('subject')}><option value="">Any subject</option>{subjects.map(s => <option key={s}>{s}</option>)}</select></label>
        <label>Access type<select value={form.access ?? ''} onChange={set('access')}><option value="">Any access</option><option value="open">Open access</option><option value="restricted">Restricted</option></select></label>
        <label>Author<input value={form.author ?? ''} onChange={set('author')}/></label>
        <label>Keywords<input value={form.keyword ?? ''} onChange={set('keyword')}/></label>
        <label>DOI<input value={form.doi ?? ''} onChange={set('doi')} placeholder="10.xxxx/..."/></label>
        <label>Published from<input type="date" value={form.from ?? ''} onChange={set('from')}/></label>
        <label>Published to<input type="date" value={form.to ?? ''} onChange={set('to')}/></label>
        <label>Volume<input type="number" min={1} value={form.volume ?? ''} onChange={set('volume')}/></label>
        <label>Issue<input type="number" min={1} value={form.issue ?? ''} onChange={set('issue')}/></label>
        <div className="pt-adv-actions"><button className="btn gold">Apply filters</button>
          <button type="button" className="btn ghost" onClick={() => { setForm({}); push({}) }}>Clear all</button></div>
      </fieldset>)}
    </form>

    <div className="pt-resbar">
      <p role="status">{busy ? 'Searching…' : `${total} result${total === 1 ? '' : 's'}`}</p>
      <label className="pt-sort">Sort by
        <select value={sp.get('sort') ?? 'relevance'} onChange={e => push({ ...Object.fromEntries(KEYS.map(k => [k, sp.get(k) ?? ''])), sort: e.target.value })}>
          <option value="relevance">Relevance</option><option value="newest">Newest</option><option value="oldest">Oldest</option>
          <option value="views">Most viewed</option><option value="downloads">Most downloaded</option><option value="cited">Most cited</option><option value="title">Title A–Z</option></select></label>
    </div>
    {active.length > 0 && <p className="pt-chips">{active.map(k => (
      <button key={k} type="button" className="chip on" aria-label={`Remove filter ${LABELS[k]}`}
        onClick={() => push({ ...Object.fromEntries(KEYS.map(x => [x, sp.get(x) ?? ''])), [k]: '' })}>
        {LABELS[k]}: {k === 'journal' ? journalName(sp.get(k)!) : sp.get(k)} ✕</button>))}</p>}
    {err && <p role="alert">Search failed: {err}</p>}
    {rows.map(a => <ArticleCard key={a.id} a={a}/>)}
    {!busy && !err && rows.length === 0 && <Empty>No articles match your search. Try fewer or broader terms.</Empty>}
    <Pager page={params.page ?? 1} total={total} size={PAGE_SIZE} onPage={p => push(Object.fromEntries(KEYS.map(k => [k, sp.get(k) ?? ''])), p)}/>
  </section></Layout>)
}
