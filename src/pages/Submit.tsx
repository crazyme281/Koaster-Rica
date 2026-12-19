import { FormEvent, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { getJournals, Journal } from '../lib/portal'
export default function Submit() {
  const { user, profile } = useAuth(); const [msg, setMsg] = useState(''); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false)
  const loc = useLocation(); const wanted = new URLSearchParams(loc.search).get('journal') ?? ''
  const [journals, setJournals] = useState<Journal[] | null>(null); const [journalId, setJournalId] = useState('')
  useEffect(() => {
    getJournals().then(list => {
      const open = list.filter(j => j.operating_status === 'active'); setJournals(open)
      const pre = open.find(j => j.id === wanted || j.slug === wanted)
      setJournalId(pre?.id ?? (open.length === 1 ? open[0].id : ''))
    })
  }, [wanted])
  const chosen = journals?.find(j => j.id === journalId)
  async function go(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!user) return; if (!journalId) return setMsg('Please choose the journal you are submitting to.'); setBusy(true); setMsg('')
    const f = new FormData(e.currentTarget); const s = (k: string) => String(f.get(k) ?? '').trim()
    const { data, error } = await supabase.from('manuscripts').insert({
      author_id: user.id, journal_id: journalId, title_en: s('title_en'), title_fr: s('title_fr'), abstract_en: s('abstract_en'), abstract_fr: s('abstract_fr'),
      keywords: s('keywords').split(',').map(k => k.trim()).filter(Boolean), language: s('language'), cover_letter: s('cover_letter') || null,
      declaration_originality: f.get('orig') === 'on', declaration_coi: f.get('coi') === 'on', author_consent: f.get('consent') === 'on' }).select('id').single()
    if (error || !data) { setBusy(false); return setMsg(error?.message ?? 'Submission failed') }
    const a = await supabase.from('manuscript_authors').insert({ manuscript_id: data.id, position: 1, full_name: profile?.full_name || user.email || '', email: user.email ?? '', affiliation: profile?.affiliation, orcid: profile?.orcid, is_corresponding: true })
    setBusy(false); if (a.error) return setMsg(a.error.message); setOk(true)
  }
  if (ok) return <><section className="wrap page narrow"><h1>Submission received</h1><p>Your manuscript is now in the editorial queue.</p><Link className="btn gold" to="/dashboard">Go to dashboard</Link></section></>
  return (<><section className="wrap page narrow"><h1>Submit a manuscript</h1><form onSubmit={go}>
    <label>Journal<select name="journal" required value={journalId} onChange={e => setJournalId(e.target.value)} disabled={!journals}>
      <option value="">{journals ? (journals.length ? 'Choose a journal' : 'No journals are accepting submissions') : 'Loading journals…'}</option>
      {journals?.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
    {chosen && <p className="muted">Review the <Link className="lnk" to={`/journals/${chosen.slug}/instructions-for-authors`}>instructions for authors</Link>
      {chosen.peer_review_model ? ` · ${chosen.peer_review_model}` : ''}. Not sure it fits? <Link className="lnk" to="/journal-finder">Find the right journal</Link>.</p>}
    <label>Manuscript language<select name="language"><option value="en">English</option><option value="fr">Français</option></select></label>
    <label>Title (English)<input name="title_en" required/></label><label>Title (French)<input name="title_fr" required/></label>
    <label>Abstract (English)<textarea name="abstract_en" rows={5} required/></label><label>Abstract (French)<textarea name="abstract_fr" rows={5} required/></label>
    <label>Keywords (comma separated)<input name="keywords" required/></label><label>Cover letter<textarea name="cover_letter" rows={4}/></label>
    <label><input type="checkbox" name="orig" required/> This work is original and not under review elsewhere</label>
    <label><input type="checkbox" name="coi" required/> I have declared any conflicts of interest</label>
    <label><input type="checkbox" name="consent" required/> All authors consent to this submission</label>
    <button className="btn gold" disabled={busy}>{busy ? 'Submitting…' : 'Submit manuscript'}</button>{msg && <p role="alert">{msg}</p>}</form></section></>)
}
