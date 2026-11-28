import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import { getIssues, getFeatured, Issue, Article } from '../lib/supabase'
const features = [
  ['🌐', 'Interdisciplinary Focus', 'Bridging knowledge across disciplines.'],
  ['📖', 'Bilingual Scholarship', 'Research in English and French, with a second-language abstract.'],
  ['👥', 'Global Community', 'Connecting researchers worldwide.'],
  ['💡', 'Ideas for Impact', 'Turning ideas into real-world solutions.']]
export default function Home() {
  const [issues, setIssues] = useState<Issue[]>([]); const [feat, setFeat] = useState<Article[]>([])
  useEffect(() => { getIssues().then(setIssues); getFeatured().then(setFeat) }, [])
  return (<Layout>
    <section className="hero">
      <div className="logo-mark" aria-hidden="true"><img src="/koaster-logo.jpg" alt="" loading="eager"/></div>
      <div className="wrap hero-in">
        <span className="pill">Open for submissions</span>
        <h1>An International Bilingual Journal of Interdisciplinary <em>Scholarship</em></h1>
        <p className="lead">A meeting coast where languages, cultures, disciplines, edu-tech and ideas converge.</p>
        <div className="row"><Link to="/submit" className="btn gold">Submit Your Work</Link><Link to="/issues" className="btn ghost">Explore Issues</Link></div>
      </div></section>
    <section className="features wrap">{features.map(([i, t, d]) => <article key={t}><span className="ico">{i}</span><h3>{t}</h3><p>{d}</p></article>)}</section>
    <section className="about"><div className="wrap"><h2 className="rule">About Koastal Rica</h2>
      <p>A leading international bilingual journal dedicated to advancing knowledge, fostering cross-cultural understanding and promoting innovative research across modern languages, diplomatic studies, linguistics, cultural studies and education technology.</p></div></section>
    <section className="wrap block"><h2>Recent issues</h2><div className="grid">
      {issues.map(i => <Link key={i.id} to="/issues" className="card"><small>Vol. {i.volume}, No. {i.number}</small><h3>{i.title_en}</h3><p>{i.year}</p></Link>)}</div>
      <h2 className="sp">Featured publications</h2>
      {feat.length ? <div className="grid">{feat.map(a => <article key={a.id} className="card"><small>{a.doi ?? 'Article'}</small><h3>{a.title_en}</h3><p>{a.authors_text}</p></article>)}</div>
        : <p className="muted">Featured articles will appear here once the first issue is published.</p>}
    </section></Layout>)
}
