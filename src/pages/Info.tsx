import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import { Prose } from '../components/PortalBits'
import { getPublisherSettings, PublisherSettings } from '../lib/portal'
import { supabase } from '../lib/supabase'
const stages = ['Received', 'Editorial screening', 'Peer review', 'Revision', 'Decision', 'Publication']

const sections: [keyof PublisherSettings, string, string][] = [
  ['about', 'Company profile', 'profile'], ['mission', 'Publishing mission', 'mission'],
  ['open_access_policy', 'Open-access policies', 'open-access'], ['research_ethics', 'Research ethics', 'ethics'],
  ['editorial_standards', 'Editorial standards', 'standards'], ['partnerships', 'Publishing partnerships', 'partnerships'],
  ['contact', 'Contact information', 'contact']]

export function About() {
  const [cfg, setCfg] = useState<PublisherSettings>({}); const [email, setEmail] = useState('')
  useEffect(() => {
    getPublisherSettings().then(setCfg)
    supabase.from('journal_settings').select('value').eq('key', 'journal').maybeSingle().then(({ data }) => setEmail(String((data?.value as { contact_email?: string })?.contact_email ?? '')))
  }, [])
  const filled = sections.filter(([k]) => cfg[k])
  return (<Layout><section className="wrap page"><h1>About the journal</h1>
    <p>Koastal Rica is published by the Department of Modern Languages and Diplomatic Studies at the University of Calabar. Every article carries its title and abstract in two languages, and every manuscript goes through double-blind peer review.</p>
    {filled.length > 0 && <nav className="pt-toc" aria-label="On this page">{filled.map(([k, t, id]) => <a key={k} href={`#${id}`} className="chip">{t}</a>)}</nav>}
    {filled.map(([k, t, id]) => <section key={k} id={id} className="pt-about"><h2>{t}</h2><Prose text={String(cfg[k])}/></section>)}
    {!cfg.contact && email && <section id="contact" className="pt-about"><h2>Contact information</h2><p><a className="lnk" href={`mailto:${email}`}>{email}</a></p></section>}
    <div className="row"><Link to="/journals" className="btn gold">Browse journals</Link><Link to="/editorial-process" className="btn ghost">Editorial process</Link></div>
  </section></Layout>)
}
export const Guidelines = () => (<Layout><section className="wrap page"><h1>Author guidelines</h1>
  <p>Submit in English or French, with a title and abstract in the other language. Research articles run 6,000–9,000 words, review articles 4,000–7,000, case studies 2,000–4,000, and book reviews 1,000–1,500.</p>
  <h2>Review stages</h2><ol className="stages">{stages.map(s => <li key={s}>{s}</li>)}</ol>
  <Link to="/submit" className="btn gold">Start a submission</Link></section></Layout>)
