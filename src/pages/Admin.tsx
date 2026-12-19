import { FormEvent, useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Role, useAuth } from '../lib/auth'
import { AdminApc, AdminArticles, AdminBoards, AdminCollections, AdminHomepage, AdminIndexing, AdminJournalInfo, AdminJournals, AdminNews, AdminSections, AdminStatistics, AdminCategories, AdminMetrics, AdminProcess, AdminRecommendations } from './AdminContent'
import AdminInvoices from './AdminInvoices'
// Admin-only. The UI is a convenience: the database (RLS) is what actually restricts these writes to admins.
const ROLES: Role[] = ['author', 'reviewer', 'editor', 'admin']
type U = { id: string; full_name: string; email: string | null; roles: Role[] }
type I = { id: string; volume: number; number: number; year: number; title_en: string; title_fr: string | null; status: string; archived: boolean; journal_id: string }

function Overview() {
  const [n, setN] = useState<Record<string, number>>({})
  useEffect(() => { (async () => {
    const c = async (t: string) => (await supabase.from(t).select('id', { count: 'exact', head: true })).count ?? 0
    const [users, manuscripts, issues, articles] = await Promise.all([c('profiles'), c('manuscripts'), c('issues'), c('articles')])
    setN({ Users: users, Manuscripts: manuscripts, Issues: issues, Articles: articles }) })() }, [])
  return <div className="stats">{['Users', 'Manuscripts', 'Issues', 'Articles'].map(k => <div key={k} className="panel stat"><b>{n[k] ?? '…'}</b><span>{k}</span></div>)}</div>
}

function Users() {
  const { user } = useAuth(); const [rows, setRows] = useState<U[]>([]); const [q, setQ] = useState(''); const [err, setErr] = useState('')
  const load = useCallback(async () => {
    const [p, r] = await Promise.all([supabase.from('profiles').select('id,full_name,email').order('created_at', { ascending: false }), supabase.from('user_roles').select('user_id,role')])
    if (p.error || r.error) return setErr((p.error ?? r.error)!.message)
    const m = new Map<string, Role[]>(); (r.data as { user_id: string; role: Role }[]).forEach(x => m.set(x.user_id, [...(m.get(x.user_id) ?? []), x.role]))
    setRows((p.data as Omit<U, 'roles'>[]).map(u => ({ ...u, roles: m.get(u.id) ?? [] })))
  }, [])
  useEffect(() => { load() }, [load])
  async function toggle(u: U, role: Role) {
    setErr(''); const has = u.roles.includes(role)
    if (has && role === 'admin' && u.id === user?.id) return setErr('You cannot remove your own admin role.')
    const { error } = has ? await supabase.from('user_roles').delete().eq('user_id', u.id).eq('role', role) : await supabase.from('user_roles').insert({ user_id: u.id, role })
    if (error) setErr(error.message); else load()
  }
  const shown = rows.filter(u => `${u.full_name} ${u.email ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  return (<div className="panel"><h2>Users and roles</h2><label>Search<input value={q} onChange={e => setQ(e.target.value)} placeholder="Name or email"/></label>
    {err && <p role="alert">{err}</p>}
    <div className="tscroll"><table><thead><tr><th>Name</th><th>Email</th><th>Roles (tap to toggle)</th></tr></thead><tbody>
      {shown.length ? shown.map(u => <tr key={u.id}><td>{u.full_name || '—'}</td><td>{u.email ?? '—'}</td><td>
        {ROLES.map(r => <button key={r} type="button" className={`chip ${u.roles.includes(r) ? 'on' : ''}`} aria-pressed={u.roles.includes(r)} onClick={() => toggle(u, r)}>{r}</button>)}</td></tr>)
        : <tr><td colSpan={3} className="muted">No users found.</td></tr>}</tbody></table></div></div>)
}

function Issues() {
  const [rows, setRows] = useState<I[]>([]); const [err, setErr] = useState(''); const [js, setJs] = useState<{ id: string; title: string }[]>([])
  useEffect(() => { supabase.from('journals').select('id,title').order('title').then(({ data }) => setJs((data ?? []) as { id: string; title: string }[])) }, [])
  const jname = (id: string) => js.find(x => x.id === id)?.title ?? '—'
  const load = useCallback(async () => { const { data, error } = await supabase.from('issues').select('id,volume,number,year,title_en,title_fr,status,archived,journal_id').order('year', { ascending: false }).order('volume', { ascending: false }).order('number', { ascending: false }); if (error) setErr(error.message); else setRows(data as I[]) }, [])
  useEffect(() => { load() }, [load])
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; const f = new FormData(form); const s = (k: string) => String(f.get(k) ?? '').trim()
    const { error } = await supabase.from('issues').insert({ ...(s('journal_id') ? { journal_id: s('journal_id') } : {}), volume: Number(s('volume')), number: Number(s('number')), year: Number(s('year')), title_en: s('title_en'), title_fr: s('title_fr') || null, description_en: s('description_en') || null })
    if (error) setErr(error.message); else { setErr(''); form.reset(); load() }
  }
  async function setStatus(i: I, status: 'draft' | 'published') {
    const { error } = await supabase.from('issues').update({ status, published_at: status === 'published' ? new Date().toISOString() : null }).eq('id', i.id)
    if (error) setErr(error.message); else load()
  }
  async function setArchived(i: I) {
    const { error } = await supabase.from('issues').update({ archived: !i.archived }).eq('id', i.id)
    if (error) setErr(error.message); else load()
  }
  return (<div className="panel"><h2>Journal issues</h2>{err && <p role="alert">{err}</p>}
    <form onSubmit={add}><label>Journal<select name="journal_id">{js.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label><div className="formrow">
      <label>Volume<input name="volume" type="number" min={1} required/></label><label>Number<input name="number" type="number" min={1} required/></label><label>Year<input name="year" type="number" min={2000} max={2100} required/></label></div>
      <label>Title (English)<input name="title_en" required/></label><label>Title (French)<input name="title_fr"/></label>
      <label>Description<textarea name="description_en" rows={3}/></label><button className="btn gold">Create issue (draft)</button></form>
    <div className="tscroll"><table><thead><tr><th>Journal</th><th>Issue</th><th>Title</th><th>Status</th><th></th></tr></thead><tbody>
      {rows.length ? rows.map(i => <tr key={i.id}><td>{jname(i.journal_id)}</td><td>Vol. {i.volume}, No. {i.number} ({i.year})</td><td>{i.title_en}</td><td><span className="tag">{i.status}</span>{i.archived && <span className="tag">archived</span>}</td>
        <td><button type="button" className="chip" onClick={() => setStatus(i, i.status === 'published' ? 'draft' : 'published')}>{i.status === 'published' ? 'Unpublish' : 'Publish'}</button><button type="button" className="chip" onClick={() => setArchived(i)}>{i.archived ? 'Unarchive' : 'Archive'}</button></td></tr>)
        : <tr><td colSpan={5} className="muted">No issues yet.</td></tr>}</tbody></table></div></div>)
}

function Settings() {
  const [v, setV] = useState<Record<string, unknown>>({}); const [msg, setMsg] = useState('')
  useEffect(() => { supabase.from('journal_settings').select('value').eq('key', 'journal').maybeSingle().then(({ data }) => setV((data?.value as Record<string, unknown>) ?? {})) }, [])
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget)
    const value = { ...v, name: String(f.get('name')), contact_email: String(f.get('contact_email')) }
    const { error } = await supabase.from('journal_settings').upsert({ key: 'journal', value, updated_at: new Date().toISOString() })
    setMsg(error ? error.message : 'Settings saved.'); if (!error) setV(value)
  }
  return (<div className="panel"><h2>Journal settings</h2><form key={JSON.stringify(v)} onSubmit={save}>
    <label>Journal name<input name="name" defaultValue={String(v.name ?? '')} required/></label>
    <label>Contact email<input name="contact_email" type="email" defaultValue={String(v.contact_email ?? '')} required/></label>
    <button className="btn gold">Save settings</button>{msg && <p role="status">{msg}</p>}</form></div>)
}

const tabs = [['overview', 'Overview'], ['users', 'Users and roles'], ['issues', 'Issues'], ['settings', 'Settings'],
  ['homepage', 'Homepage'], ['journals', 'Journals'], ['jinfo', 'Journal information'], ['boards', 'Editorial boards'], ['indexing', 'Indexing'],
  ['apc', 'APC'], ['articles', 'Articles'], ['sections', 'Sections'], ['collections', 'Collections'], ['news', 'News'], ['stats', 'Statistics'],
  ['categories', 'Categories'], ['metrics', 'Metrics'], ['process', 'Editorial process'], ['recs', 'Recommendations'], ['invoices', 'Invoices']] as const
export default function Admin() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>('overview')
  return (<section className="wrap page-lite"><h1>Administration</h1>
    <div className="tabs" role="tablist">{tabs.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}</div>
    <div className="dmain">{tab === 'overview' && <Overview/>}{tab === 'users' && <Users/>}{tab === 'issues' && <Issues/>}{tab === 'settings' && <Settings/>}
      {tab === 'homepage' && <AdminHomepage/>}{tab === 'journals' && <AdminJournals/>}{tab === 'jinfo' && <AdminJournalInfo/>}{tab === 'boards' && <AdminBoards/>}
      {tab === 'indexing' && <AdminIndexing/>}{tab === 'apc' && <AdminApc/>}{tab === 'articles' && <AdminArticles/>}{tab === 'sections' && <AdminSections/>}
      {tab === 'collections' && <AdminCollections/>}{tab === 'news' && <AdminNews/>}{tab === 'stats' && <AdminStatistics/>}
      {tab === 'categories' && <AdminCategories/>}{tab === 'metrics' && <AdminMetrics/>}{tab === 'process' && <AdminProcess/>}{tab === 'recs' && <AdminRecommendations/>}{tab === 'invoices' && <AdminInvoices/>}</div></section>)
}
