import { FormEvent, useCallback, useEffect, useState } from 'react'
import type React from 'react'
import { supabase } from '../lib/supabase'
import ImageField from '../components/ImageField'
import { COLLECTION_KINDS, compact, fmtDate, METRIC_LABELS, getPublisherSettings, getStats, MEMBER_ROLES, NEWS_KINDS, PublisherSettings, Stats } from '../lib/portal'

/* Generic content manager. The UI is a convenience: Row Level Security (editor/admin only) is what enforces who can write. */
type Opt = [string, string]
type Row = Record<string, any>
export type F = {
  key: string; label: string; type?: 'text' | 'textarea' | 'number' | 'date' | 'select' | 'checkbox' | 'url' | 'email' | 'json' | 'image' | 'csv'
  options?: Opt[]; lookup?: 'issues' | 'sections' | 'journals' | 'articles' | 'categories' | 'profiles'; required?: boolean; list?: boolean; hint?: string; step?: string
}
type Props = { table: string; title: string; fields: F[]; scoped?: boolean; order: string; ascending?: boolean; canCreate?: boolean; canDelete?: boolean; note?: string; extra?: (jid: string) => JSX.Element }

async function loadLookup(kind: string, jid: string): Promise<Opt[]> {
  if (kind === 'journals') { const { data } = await supabase.from('journals').select('id,title').order('title'); return ((data ?? []) as Row[]).map(r => [r.id, r.title]) }
  if (kind === 'categories') { const { data } = await supabase.from('journal_categories').select('id,name').order('position'); return ((data ?? []) as Row[]).map(r => [r.id, r.name]) }
  if (kind === 'profiles') { const { data } = await supabase.from('profiles').select('id,full_name,email').order('full_name').limit(500); return ((data ?? []) as Row[]).map(r => [r.id, `${r.full_name || 'Unnamed'}${r.email ? ` (${r.email})` : ''}`]) }
  if (kind === 'issues') { const { data } = await supabase.from('issues').select('id,volume,number,year').eq('journal_id', jid).order('year', { ascending: false }); return ((data ?? []) as Row[]).map(r => [r.id, `Vol. ${r.volume}, No. ${r.number} (${r.year})`]) }
  if (kind === 'sections') { const { data } = await supabase.from('journal_sections').select('id,name').eq('journal_id', jid).order('position'); return ((data ?? []) as Row[]).map(r => [r.id, r.name]) }
  const { data } = await supabase.from('articles').select('id,title_en').eq('journal_id', jid).order('published_at', { ascending: false }); return ((data ?? []) as Row[]).map(r => [r.id, r.title_en])
}

export function JournalPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [list, setList] = useState<Opt[]>([])
  useEffect(() => { loadLookup('journals', '').then(l => { setList(l); if (!value && l[0]) onChange(l[0][0]) }) }, []) // eslint-disable-line
  return (<label>Journal<select value={value} onChange={e => onChange(e.target.value)}>{list.length === 0 && <option value="">No journals yet</option>}{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>)
}

export function Crud({ table, title, fields, scoped = true, order, ascending = true, canCreate = true, canDelete = true, note, extra }: Props) {
  const [jid, setJid] = useState(''); const [rows, setRows] = useState<Row[]>([]); const [err, setErr] = useState(''); const [msg, setMsg] = useState('')
  const [editing, setEditing] = useState<string | null>(null); const [form, setForm] = useState<Record<string, any>>({}); const [opts, setOpts] = useState<Record<string, Opt[]>>({})
  const ready = !scoped || !!jid

  const load = useCallback(async () => {
    if (!ready) return
    let q = supabase.from(table).select('*').order(order, { ascending }).limit(500)
    if (scoped) q = q.eq('journal_id', jid)
    const { data, error } = await q; if (error) setErr(error.message); else { setErr(''); setRows((data ?? []) as Row[]) }
  }, [table, order, ascending, scoped, jid, ready])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!ready) return
    const kinds = Array.from(new Set(fields.map(f => f.lookup).filter(Boolean) as string[]))
    Promise.all(kinds.map(k => loadLookup(k, jid).then(o => [k, o] as const))).then(r => setOpts(Object.fromEntries(r)))
  }, [jid, ready]) // eslint-disable-line

  const optsFor = (f: F): Opt[] => f.options ?? (f.lookup ? opts[f.lookup] ?? [] : [])
  const blank = () => { const o: Record<string, any> = {}; fields.forEach(f => { o[f.key] = f.type === 'checkbox' ? (f.key === 'is_published' || f.key === 'open_access') : (f.type === 'select' && !f.lookup && f.required ? f.options?.[0]?.[0] ?? '' : '') }); return o }
  function edit(r: Row) {
    const o: Record<string, any> = {}
    fields.forEach(f => { const v = r[f.key]; o[f.key] = f.type === 'checkbox' ? !!v : f.type === 'json' ? JSON.stringify(v ?? [], null, 1) : f.type === 'csv' ? (Array.isArray(v) ? v.join(', ') : '') : v ?? '' })
    setForm(o); setEditing(r.id); setMsg('')
  }
  async function save(e: FormEvent) {
    e.preventDefault(); setErr(''); setMsg('')
    const payload: Row = {}
    try {
      fields.forEach(f => {
        const v = form[f.key]
        payload[f.key] = f.type === 'checkbox' ? !!v : f.type === 'number' ? (v === '' ? null : Number(v)) : f.type === 'json' ? JSON.parse(String(v || '[]')) : f.type === 'csv' ? String(v ?? '').split(',').map(x => x.trim()).filter(Boolean) : v === '' ? null : v })
    } catch { return setErr('One of the JSON fields is not valid JSON.') }
    if (scoped && editing === 'new') payload.journal_id = jid
    const { error } = editing === 'new' ? await supabase.from(table).insert(payload) : await supabase.from(table).update(payload).eq('id', editing!)
    if (error) return setErr(error.message)
    setMsg('Saved.'); setEditing(null); load()
  }
  async function del(r: Row) {
    if (!window.confirm('Delete this record? This cannot be undone.')) return
    const { error } = await supabase.from(table).delete().eq('id', r.id); if (error) setErr(error.message); else load()
  }
  const show = (f: F, r: Row): React.ReactNode => {
    const v = r[f.key]; if (v == null || v === '') return '—'
    if (f.type === 'checkbox') return v ? 'Yes' : 'No'
    if (f.type === 'select') return optsFor(f).find(o => o[0] === v)?.[1] ?? String(v)
    if (f.type === 'date') return fmtDate(String(v))
    if (f.type === 'json') return `${(v as unknown[]).length} item(s)`
    if (f.type === 'image') return <img src={String(v)} alt="" className="imgfield-thumb"/>
    if (f.type === 'csv') return (v as string[]).join(', ') || '—'
    const s = String(v); return s.length > 70 ? `${s.slice(0, 70)}…` : s
  }
  const cols = fields.filter(f => f.list)

  return (<div className="panel"><h2>{title}</h2>{note && <p className="muted">{note}</p>}
    {scoped && <JournalPicker value={jid} onChange={v => { setJid(v); setEditing(null) }}/>}
    {err && <p role="alert">{err}</p>}{msg && <p role="status">{msg}</p>}
    {editing ? (<form onSubmit={save}><h3>{editing === 'new' ? 'New record' : 'Edit record'}</h3>
      <div className="formrow">{fields.filter(f => f.type !== 'textarea' && f.type !== 'json' && f.type !== 'image').map(f => f.type === 'checkbox'
        ? <label key={f.key} className="ck"><input type="checkbox" checked={!!form[f.key]} onChange={e => setForm({ ...form, [f.key]: e.target.checked })}/> {f.label}</label>
        : f.type === 'select' ? <label key={f.key}>{f.label}<select required={f.required} value={form[f.key] ?? ''} onChange={e => setForm({ ...form, [f.key]: e.target.value })}>
            {!f.required && <option value="">{f.lookup === 'journals' ? 'Publisher-wide (no journal)' : '— none —'}</option>}{optsFor(f).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        : <label key={f.key}>{f.label}<input type={f.type ?? 'text'} step={f.step} required={f.required} value={form[f.key] ?? ''} onChange={e => setForm({ ...form, [f.key]: e.target.value })}/>{f.hint && <small className="muted">{f.hint}</small>}</label>)}</div>
      {fields.filter(f => f.type === 'image').map(f => <ImageField key={f.key} label={f.label} folder={table} value={form[f.key] ?? ''} onChange={v => setForm({ ...form, [f.key]: v })}/>)}
      {fields.filter(f => f.type === 'textarea' || f.type === 'json').map(f => <label key={f.key}>{f.label}<textarea rows={f.type === 'json' ? 6 : 5} required={f.required} value={form[f.key] ?? ''} onChange={e => setForm({ ...form, [f.key]: e.target.value })}/>{f.hint && <small className="muted">{f.hint}</small>}</label>)}
      <div className="row" style={{ marginTop: 0 }}><button className="btn gold">Save</button><button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button></div></form>)
      : canCreate && <p><button type="button" className="btn gold sm" disabled={!ready} onClick={() => { setForm(blank()); setEditing('new'); setMsg('') }}>Add new</button></p>}
    <div className="tscroll"><table><thead><tr>{cols.map(c => <th key={c.key}>{c.label}</th>)}<th></th></tr></thead><tbody>
      {rows.length ? rows.map(r => <tr key={r.id}>{cols.map(c => <td key={c.key}>{show(c, r)}</td>)}
        <td style={{ whiteSpace: 'nowrap' }}><button type="button" className="chip" onClick={() => edit(r)}>Edit</button>{canDelete && <button type="button" className="chip" onClick={() => del(r)}>Delete</button>}</td></tr>)
        : <tr><td colSpan={cols.length + 1} className="muted">Nothing here yet.</td></tr>}</tbody></table></div>
    {extra && ready && extra(jid)}</div>)
}

const STATUS: Opt[] = [['draft', 'Draft'], ['published', 'Published'], ['archived', 'Archived']]
const COV: Opt[] = [['current', 'Current'], ['pending', 'Pending'], ['discontinued', 'Discontinued']]

export const AdminJournals = () => <Crud table="journals" scoped={false} order="title" title="Journal management" fields={[
  { key: 'slug', label: 'URL slug', required: true, hint: 'lowercase-letters-and-dashes', list: true }, { key: 'title', label: 'Title', required: true, list: true },
  { key: 'abbreviation', label: 'Abbreviation', list: true }, { key: 'subject_area', label: 'Subject area', list: true }, { key: 'status', label: 'Status', type: 'select', options: STATUS, required: true, list: true },
  { key: 'category_id', label: 'Academic category', type: 'select', lookup: 'categories', list: true },
  { key: 'operating_status', label: 'Operating status', type: 'select', required: true, list: true, options: [['active', 'Active'], ['inactive', 'Inactive'], ['discontinued', 'Discontinued']], hint: 'Only active journals accept submissions' },
  { key: 'issn_print', label: 'ISSN (print)' }, { key: 'issn_online', label: 'eISSN (online)' }, { key: 'frequency', label: 'Publication frequency', hint: 'e.g. monthly, quarterly' },
  { key: 'launched_year', label: 'Year launched', type: 'number' }, { key: 'publisher', label: 'Publisher' }, { key: 'peer_review_model', label: 'Peer-review model', hint: 'e.g. Double-blind peer review' },
  { key: 'website_url', label: 'Journal website', type: 'url' }, { key: 'owner_id', label: 'Publisher account (receives invoices)', type: 'select', lookup: 'profiles' },
  { key: 'keywords', label: 'Journal keywords (comma separated)', type: 'csv' }, { key: 'open_access', label: 'Open access', type: 'checkbox' },
  { key: 'logo_url', label: 'Journal logo', type: 'image' },
  { key: 'tagline', label: 'Home page headline' }, { key: 'description', label: 'Short description', type: 'textarea' },
  { key: 'highlights', label: 'Home page highlights (JSON)', type: 'json', hint: '[{"icon":"🌐","title":"…","text":"…"}]' }]}/>
export const AdminJournalInfo = () => <Crud table="journals" scoped={false} order="title" canCreate={false} canDelete={false} title="Journal information" note="Edit the pages shown under Journal Information. Separate paragraphs with a blank line."
  fields={[{ key: 'title', label: 'Journal', list: true, required: true }, { key: 'aims_scope', label: 'Aims & scope', type: 'textarea' }, { key: 'instructions_for_authors', label: 'Instructions for authors', type: 'textarea' },
    { key: 'history', label: 'History', type: 'textarea' }, { key: 'publishing_policies', label: 'Publishing policies', type: 'textarea' }, { key: 'publication_ethics', label: 'Publication ethics policy', type: 'textarea' }, { key: 'editorial_office', label: 'Editorial office', type: 'textarea' }, { key: 'contact_email', label: 'Contact email', type: 'email', list: true }]}/>
export const AdminBoards = () => <Crud table="editorial_members" order="position" title="Editorial boards" note="Only add people who have agreed to serve; nothing is shown unless published." fields={[
  { key: 'full_name', label: 'Full name', required: true, list: true }, { key: 'role', label: 'Role', type: 'select', options: MEMBER_ROLES, required: true, list: true },
  { key: 'academic_title', label: 'Academic title' }, { key: 'affiliation', label: 'Affiliation', list: true }, { key: 'country', label: 'Country', list: true },
  { key: 'orcid', label: 'ORCID', hint: '0000-0000-0000-0000' }, { key: 'photo_url', label: 'Profile photograph', type: 'image' }, { key: 'position', label: 'Order', type: 'number', required: true },
  { key: 'is_published', label: 'Published', type: 'checkbox', list: true }, { key: 'research_interests', label: 'Research interests', type: 'textarea' }, { key: 'biography', label: 'Biography', type: 'textarea' }]}/>
export const AdminIndexing = () => (<><Crud table="indexing_records" order="organization" title="Indexing services" note="List only services you have verified. A verification date is required." fields={[
  { key: 'organization', label: 'Indexing organisation', required: true, list: true }, { key: 'coverage_status', label: 'Coverage status', type: 'select', options: COV, required: true, list: true },
  { key: 'coverage_start', label: 'Coverage start', type: 'date', list: true }, { key: 'coverage_end', label: 'Coverage end', type: 'date' },
  { key: 'verified_on', label: 'Verified on', type: 'date', required: true, list: true }, { key: 'official_url', label: 'Official indexing link', type: 'url' }]}/>
  <Crud table="archiving_records" order="service" title="Digital archiving" fields={[
  { key: 'service', label: 'Preservation service', required: true, list: true }, { key: 'coverage_status', label: 'Status', type: 'select', options: COV, required: true, list: true },
  { key: 'coverage_start', label: 'Coverage start', type: 'date', list: true }, { key: 'coverage_end', label: 'Coverage end', type: 'date' },
  { key: 'verified_on', label: 'Verified on', type: 'date', required: true, list: true }, { key: 'official_url', label: 'Official link', type: 'url' }]}/></>)

function AuditLog({ jid }: { jid: string }) {
  const [rows, setRows] = useState<Row[]>([])
  useEffect(() => { supabase.from('apc_audit_log').select('*').eq('journal_id', jid).order('changed_at', { ascending: false }).limit(30).then(({ data }) => setRows((data ?? []) as Row[])) }, [jid])
  const diff = (r: Row) => { const o = r.old_data ?? {}; const n = r.new_data ?? {}; const ks = Object.keys({ ...o, ...n }).filter(k => !['id', 'updated_at', 'journal_id'].includes(k) && JSON.stringify(o[k]) !== JSON.stringify(n[k])); return ks.map(k => `${k}: ${o[k] ?? '—'} → ${n[k] ?? '—'}`).join('; ') || '—' }
  return (<><h3 className="sp">APC audit log</h3><div className="tscroll"><table><thead><tr><th>When</th><th>Table</th><th>Action</th><th>Changes</th></tr></thead><tbody>
    {rows.length ? rows.map(r => <tr key={r.id}><td>{new Date(r.changed_at).toLocaleString()}</td><td>{r.table_name}</td><td>{r.action}</td><td>{diff(r)}</td></tr>) : <tr><td colSpan={4} className="muted">No changes recorded.</td></tr>}</tbody></table></div></>)
}
export const AdminApc = () => (<><Crud table="journal_apc" order="article_type" title="Article processing charges" note="Every change is recorded in the audit log below." fields={[
  { key: 'article_type', label: 'Article type', required: true, list: true }, { key: 'fee', label: 'Publication fee', type: 'number', step: '0.01', required: true, list: true },
  { key: 'currency', label: 'Currency (3 letters)', required: true, list: true, hint: 'e.g. USD, EUR, NGN' }, { key: 'waiver_policy', label: 'Waiver policy', type: 'textarea' },
  { key: 'discount_policy', label: 'Discount policy', type: 'textarea' }, { key: 'payment_instructions', label: 'Payment instructions', type: 'textarea' }]}
  extra={jid => <AuditLog jid={jid}/>}/>
  <Crud table="apc_payments" order="updated_at" ascending={false} title="APC payments, waivers and agreements" note="Visible to staff only." fields={[
  { key: 'article_id', label: 'Article', type: 'select', lookup: 'articles', list: true }, { key: 'amount', label: 'Amount', type: 'number', step: '0.01', required: true, list: true },
  { key: 'currency', label: 'Currency', required: true, list: true }, { key: 'waiver_type', label: 'Waiver / discount', type: 'select', required: true, list: true,
    options: [['none', 'None'], ['full', 'Full waiver'], ['partial', 'Partial waiver'], ['institutional', 'Institutional agreement'], ['editorial_discount', 'Editorial discount']] },
  { key: 'institution', label: 'Institution' }, { key: 'status', label: 'Payment status', type: 'select', required: true, list: true, options: [['pending', 'Pending'], ['paid', 'Paid'], ['waived', 'Waived'], ['refunded', 'Refunded']] },
  { key: 'note', label: 'Note', type: 'textarea' }]}/></>)

export const AdminSections = () => <Crud table="journal_sections" order="position" title="Sections" fields={[
  { key: 'name', label: 'Section name', required: true, list: true }, { key: 'position', label: 'Order', type: 'number', required: true, list: true }, { key: 'description', label: 'Description', type: 'textarea', list: true }]}/>

function CollectionArticles({ jid }: { jid: string }) {
  const [cols, setCols] = useState<Opt[]>([]); const [cid, setCid] = useState(''); const [inC, setInC] = useState<Row[]>([]); const [all, setAll] = useState<Opt[]>([]); const [pick, setPick] = useState(''); const [err, setErr] = useState('')
  useEffect(() => { supabase.from('journal_collections').select('id,title').eq('journal_id', jid).then(({ data }) => { const l = ((data ?? []) as Row[]).map(r => [r.id, r.title] as Opt); setCols(l); setCid(l[0]?.[0] ?? '') }); loadLookup('articles', jid).then(setAll) }, [jid])
  const load = useCallback(() => { if (!cid) return setInC([]); supabase.from('collection_articles').select('article_id, articles(title_en)').eq('collection_id', cid).then(({ data }) => setInC((data ?? []) as Row[])) }, [cid])
  useEffect(load, [load])
  const add = async () => { if (!pick) return; const { error } = await supabase.from('collection_articles').insert({ collection_id: cid, article_id: pick }); setErr(error?.message ?? ''); setPick(''); load() }
  const remove = async (a: string) => { const { error } = await supabase.from('collection_articles').delete().eq('collection_id', cid).eq('article_id', a); setErr(error?.message ?? ''); load() }
  return (<><h3 className="sp">Articles in a collection</h3>{err && <p role="alert">{err}</p>}
    <label>Collection<select value={cid} onChange={e => setCid(e.target.value)}>{cols.length === 0 && <option value="">No collections yet</option>}{cols.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    <ul className="pt-list">{inC.map(r => <li key={r.article_id}>{r.articles?.title_en} <button type="button" className="chip" onClick={() => remove(r.article_id)}>Remove</button></li>)}{inC.length === 0 && cid && <li className="muted">No articles yet.</li>}</ul>
    {cid && <div className="formrow"><label>Add article<select value={pick} onChange={e => setPick(e.target.value)}><option value="">Choose an article</option>{all.filter(a => !inC.some(r => r.article_id === a[0])).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <button type="button" className="btn gold sm" onClick={add} disabled={!pick}>Add to collection</button></div>}</>)
}
export const AdminCollections = () => <Crud table="journal_collections" order="created_at" ascending={false} title="Collections and special issues" fields={[
  { key: 'title', label: 'Title', required: true, list: true }, { key: 'kind', label: 'Type', type: 'select', options: COLLECTION_KINDS, required: true, list: true },
  { key: 'status', label: 'Status', type: 'select', options: STATUS, required: true, list: true }, { key: 'deadline', label: 'Submission deadline', type: 'date', list: true },
  { key: 'description', label: 'Description', type: 'textarea' }, { key: 'editorial_info', label: 'Editorial information', type: 'textarea' }]}
  extra={jid => <CollectionArticles jid={jid}/>}/>

export const AdminArticles = () => <Crud table="articles" order="published_at" ascending={false} canCreate={false} title="Article management" note="New articles are published from the manuscript workflow; here you manage how they are listed." fields={[
  { key: 'title_en', label: 'Title', required: true, list: true }, { key: 'category', label: 'Article type', hint: 'e.g. Research Article, Review', list: true },
  { key: 'issue_id', label: 'Issue', type: 'select', lookup: 'issues', list: true }, { key: 'section_id', label: 'Section', type: 'select', lookup: 'sections' },
  { key: 'access_type', label: 'Access', type: 'select', required: true, options: [['open', 'Open access'], ['restricted', 'Restricted']], list: true },
  { key: 'doi', label: 'DOI', list: true }, { key: 'pdf_path', label: 'PDF path (articles bucket)' }, { key: 'supplementary_url', label: 'Supplementary material URL', type: 'url' },
  { key: 'citation_count', label: 'Citations (verified)', type: 'number', hint: 'Enter only counts verified from an external index' }, { key: 'references_text', label: 'References', type: 'textarea' }]}/>

export const AdminNews = () => <Crud table="journal_news" scoped={false} order="created_at" ascending={false} title="News and announcements" note="Set the status to Published to show an item; Archived removes it from public pages." fields={[
  { key: 'title', label: 'Title', required: true, list: true }, { key: 'kind', label: 'Type', type: 'select', options: NEWS_KINDS, required: true, list: true },
  { key: 'journal_id', label: 'Journal', type: 'select', lookup: 'journals', list: true }, { key: 'status', label: 'Status', type: 'select', options: STATUS, required: true, list: true },
  { key: 'image_url', label: 'Featured image', type: 'image' }, { key: 'summary', label: 'Short description', type: 'textarea' }, { key: 'body', label: 'Full text', type: 'textarea' }]}/>

const STAT_KEYS: [string, string][] = [['articles', 'Published articles'], ['authors', 'Registered authors'], ['journals', 'Active journals'], ['views', 'Article views'], ['downloads', 'Article downloads'], ['countries', 'Countries represented'], ['indexed_journals', 'Indexed journals']]
export function AdminHomepage() {
  const [cfg, setCfg] = useState<PublisherSettings | null>(null); const [msg, setMsg] = useState('')
  useEffect(() => { getPublisherSettings().then(setCfg) }, [])
  if (!cfg) return <div className="panel"><p role="status">Loading…</p></div>
  const vis = cfg.stats_visible ?? STAT_KEYS.map(k => k[0])
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); const s = (k: string) => String(f.get(k) ?? '').trim()
    const value: PublisherSettings = { about: s('about'), mission: s('mission'), open_access_policy: s('open_access_policy'),
      research_ethics: s('research_ethics'), editorial_standards: s('editorial_standards'), contact: s('contact'), partnerships: s('partnerships'), stats_visible: f.getAll('stats_visible').map(String) }
    const { error } = await supabase.from('journal_settings').upsert({ key: 'publisher', value, updated_at: new Date().toISOString() })
    setMsg(error ? error.message : 'Homepage content saved.'); if (!error) setCfg(value)
  }
  const T = (k: keyof PublisherSettings, l: string, rows = 3) => <label>{l}<textarea name={k} rows={rows} defaultValue={String(cfg[k] ?? '')}/></label>
  return (<div className="panel"><h2>Homepage management</h2><p className="muted">Extra sections shown on the About page (leave a field empty to hide it) and which statistics appear on the home page. Announcements are managed under News.</p>
    <form onSubmit={save}>{T('about', 'Company profile')}{T('mission', 'Publishing mission')}{T('open_access_policy', 'Open-access policies')}
      {T('research_ethics', 'Research ethics')}{T('editorial_standards', 'Editorial standards')}{T('partnerships', 'Publishing partnerships')}{T('contact', 'Contact information')}
      <fieldset><legend>Statistics shown on the homepage</legend>{STAT_KEYS.map(([k, l]) => <label key={k} className="ck"><input type="checkbox" name="stats_visible" value={k} defaultChecked={vis.includes(k)}/> {l}</label>)}
        <small className="muted">Values always come from database records; you choose which ones to display, not what they say.</small></fieldset>
      <button className="btn gold">Save homepage content</button>{msg && <p role="status">{msg}</p>}</form></div>)
}

export function AdminStatistics() {
  const [s, setS] = useState<Stats | null | undefined>(undefined)
  useEffect(() => { getStats().then(setS) }, [])
  const rows: [string, unknown][] = s ? [['Published articles', s.articles], ['Registered authors', s.authors], ['Active journals', s.journals], ['Published issues', s.issues], ['Article views', s.views], ['Article downloads', s.downloads], ['Countries represented', s.countries], ['Indexed journals (current)', s.indexed_journals], ['Editorial board members', s.editorial_members]] : []
  return (<div className="panel"><h2>Statistics</h2><p className="muted">Calculated live from platform records. Use Homepage management to choose which indicators are displayed publicly.</p>
    {s === undefined ? <p role="status">Loading…</p> : s === null ? <p role="alert">Statistics could not be loaded. Apply the publishing portal migration first.</p>
      : <div className="stats">{rows.map(([l, v]) => <div key={l} className="panel stat"><b>{v == null ? '—' : compact(Number(v))}</b><span>{l}</span></div>)}</div>}</div>)
}

export const AdminCategories = () => <Crud table="journal_categories" scoped={false} order="position" title="Academic categories" note="Journals are grouped into these categories in the directory. A category with no journals still appears with a count of 0." fields={[
  { key: 'name', label: 'Name', required: true, list: true }, { key: 'slug', label: 'URL slug', required: true, list: true, hint: 'lowercase-letters-and-dashes' },
  { key: 'position', label: 'Order', type: 'number', required: true, list: true }]}/>

export const AdminMetrics = () => <Crud table="journal_metrics" order="metric" title="Journal metrics" note="Enter a value only when you can name its source. Each metric needs a source and a verification date; one current value is kept per metric." fields={[
  { key: 'metric', label: 'Metric', type: 'select', required: true, list: true, options: Object.entries(METRIC_LABELS) as [string, string][] },
  { key: 'value', label: 'Value', type: 'number', step: '0.01', required: true, list: true, hint: 'Days for review times' }, { key: 'metric_year', label: 'Year', type: 'number', list: true },
  { key: 'source', label: 'Source', required: true, list: true, hint: 'e.g. Clarivate JCR, Scopus, platform records' }, { key: 'source_url', label: 'Source link', type: 'url' },
  { key: 'verified_on', label: 'Verified on', type: 'date', required: true, list: true }]}/>

export const AdminProcess = () => <Crud table="editorial_process_stages" scoped={false} order="position" title="Editorial process" note="Stages shown on the Editorial Process page. Leave the journal empty for the platform-wide default; a journal with its own stages shows those instead." fields={[
  { key: 'journal_id', label: 'Journal', type: 'select', lookup: 'journals', list: true }, { key: 'position', label: 'Order', type: 'number', required: true, list: true },
  { key: 'title', label: 'Stage title', required: true, list: true }, { key: 'description', label: 'Explanation', type: 'textarea', required: true },
  { key: 'is_published', label: 'Published', type: 'checkbox', list: true }]}/>

export function AdminRecommendations() {
  const [rows, setRows] = useState<Row[] | null>(null); const [names, setNames] = useState<Record<string, string>>({}); const [err, setErr] = useState('')
  useEffect(() => {
    supabase.from('recommendation_logs').select('*').order('created_at', { ascending: false }).limit(1000).then(({ data, error }) => { if (error) setErr(error.message); else setRows((data ?? []) as Row[]) })
    supabase.from('journals').select('id,title').then(({ data }) => setNames(Object.fromEntries(((data ?? []) as Row[]).map(j => [j.id, j.title]))))
  }, [])
  if (err) return <div className="panel"><h2>Recommendation performance</h2><p role="alert">{err}</p></div>
  if (!rows) return <div className="panel"><p role="status">Loading…</p></div>
  const withResults = rows.filter(r => r.result_count > 0); const clicks = rows.filter(r => r.selected_journal_id)
  const avgTop = withResults.length ? Math.round(withResults.reduce((a, r) => a + (r.top_match ?? 0), 0) / withResults.length) : 0
  const topSel = new Map<string, number>(); clicks.forEach(r => topSel.set(r.selected_journal_id, (topSel.get(r.selected_journal_id) ?? 0) + 1))
  const agree = clicks.filter(r => r.selected_journal_id === r.top_journal_id).length
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : '—')
  const cards: [string, string][] = [['Recommendation requests', String(rows.length)], ['Returned at least one journal', pct(withResults.length, rows.length)], ['Average top match', withResults.length ? `${avgTop}%` : '—'],
    ['Went on to submit', pct(clicks.length, withResults.length)], ['Chose the top-ranked journal', pct(agree, clicks.length)]]
  return (<div className="panel"><h2>Recommendation performance</h2>
    <p className="muted">Based on the last {rows.length} requests. Only counts, discipline and journal choices are logged, never the manuscript text. "Went on to submit" counts people who pressed Submit on a recommended journal.</p>
    <div className="stats">{cards.map(([l, v]) => <div key={l} className="panel stat"><b>{v}</b><span>{l}</span></div>)}</div>
    <h3 className="sp">Most chosen journals</h3>
    <ul className="pt-list">{topSel.size ? Array.from(topSel.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => <li key={id}>{names[id] ?? 'Unknown journal'}: {n}</li>) : <li className="muted">No journal has been chosen from a recommendation yet.</li>}</ul>
    <h3 className="sp">Requests with no result</h3><p>{rows.length - withResults.length} of {rows.length}. A high number means journal scopes or keywords may need more detail.</p></div>)
}
