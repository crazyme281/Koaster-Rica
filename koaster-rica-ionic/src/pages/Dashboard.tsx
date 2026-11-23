import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
type M = { id: string; title_en: string; status: string; submitted_at: string }
type A = { id: string; status: string; due_date: string | null; manuscript: { id: string; title_en: string } | null }
const label = (s: string) => s.replace(/_/g, ' ')
function Table({ rows, empty }: { rows: M[]; empty: string }) {
  return (<div className="tscroll"><table><thead><tr><th>Title</th><th>Status</th><th>Submitted</th></tr></thead><tbody>
    {rows.length ? rows.map(r => <tr key={r.id}><td>{r.title_en}</td><td><span className="tag">{label(r.status)}</span></td><td>{new Date(r.submitted_at).toLocaleDateString('en-GB')}</td></tr>)
      : <tr><td colSpan={3} className="muted">{empty}</td></tr>}</tbody></table></div>)
}
export default function Dashboard() {
  const { user, roles, profile } = useAuth(); const staff = roles.includes('editor') || roles.includes('admin')
  const [mine, setMine] = useState<M[]>([]); const [all, setAll] = useState<M[]>([]); const [assigned, setAssigned] = useState<A[]>([]); const [err, setErr] = useState('')
  useEffect(() => { if (!user) return; (async () => {
    const m = await supabase.from('manuscripts').select('id,title_en,status,submitted_at').eq('author_id', user.id).order('submitted_at', { ascending: false })
    if (m.error) setErr(m.error.message); else setMine(m.data as M[])
    if (staff) { const a = await supabase.from('manuscripts').select('id,title_en,status,submitted_at').order('submitted_at', { ascending: false }).limit(100); if (!a.error) setAll(a.data as M[]) }
    if (roles.includes('reviewer')) { const r = await supabase.from('reviewer_assignments').select('id,status,due_date,manuscript:manuscripts(id,title_en)').eq('reviewer_id', user.id); if (!r.error) setAssigned(r.data as unknown as A[]) }
  })() }, [user, staff, roles])
  const count = (f: (s: string) => boolean) => mine.filter(m => f(m.status)).length
  const stats: [string, number][] = [['Submissions', mine.length], ['In review', count(s => ['initial_screening', 'under_review', 'revision_required'].includes(s))], ['Accepted', count(s => s === 'accepted')], ['Published', count(s => s === 'published')]]
  return (<section className="wrap page-lite"><div className="dash one">
    <div className="dmain">
      <p className="muted">{profile?.full_name} · {roles.join(', ')}</p>{err && <p role="alert">{err}</p>}
      <div className="stats">{stats.map(([t, n]) => <div key={t} className="panel stat"><b>{n}</b><span>{t}</span></div>)}</div>
      <div className="panel"><h2>My submissions</h2><Table rows={mine} empty="No submissions yet."/></div>
      {roles.includes('reviewer') && <div className="panel"><h2>Assigned to me</h2><div className="tscroll"><table><thead><tr><th>Manuscript</th><th>Status</th><th>Due</th></tr></thead><tbody>
        {assigned.length ? assigned.map(a => <tr key={a.id}><td>{a.manuscript?.title_en}</td><td><span className="tag">{a.status}</span></td><td>{a.due_date ?? '—'}</td></tr>) : <tr><td colSpan={3} className="muted">No assignments.</td></tr>}</tbody></table></div></div>}
      {staff && <div className="panel"><h2>All manuscripts</h2><Table rows={all} empty="No manuscripts yet."/></div>}
    </div></div></section>)
}
