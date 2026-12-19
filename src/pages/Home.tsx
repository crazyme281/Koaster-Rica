import { FormEvent, useEffect, useState } from 'react'
import { Link, useHistory } from 'react-router-dom'
import Layout from '../components/Layout'
import { NewsCard } from './News'
import { getIssues, getFeatured, Issue, Article } from '../lib/supabase'
import { compact, getJournals, getNews, getPublisherSettings, getStats, Journal, NewsItem, PublisherSettings, Stats } from '../lib/portal'
const features = [
  ['🌐', 'Interdisciplinary Focus', 'Bridging knowledge across disciplines.'],
  ['📖', 'Multilingual Scholarship', 'Research in English and French, with a second-language abstract.'],
  ['👥', 'Global Community', 'Connecting researchers worldwide.'],
  ['💡', 'Ideas for Impact', 'Turning ideas into real-world solutions.']]

const STAT_DEFS: [keyof Stats, string][] = [
  ['articles', 'Published articles'], ['authors', 'Registered authors'], ['journals', 'Active journals'],
  ['views', 'Article views'], ['downloads', 'Article downloads'], ['countries', 'Countries represented'],
  ['indexed_journals', 'Indexed journals']]
const DEFAULT_VISIBLE = ['articles', 'authors', 'journals', 'views', 'downloads', 'countries', 'indexed_journals']
const shortcuts = [
  ['/journals', 'Browse Journals', 'Explore every journal, its scope and subject area.', '📚'],
  ['/editorial-process', 'Editorial Process', 'See how a manuscript moves from submission to publication.', '🧭'],
  ['/journal-finder', 'Journal Finder', 'Match your manuscript with the right journal.', '🔎'],
  ['/about', 'About Us', 'Our mission, policies and contact information.', 'ℹ️']]

export default function Home() {
  const history = useHistory()
  const [issues, setIssues] = useState<Issue[]>([]); const [feat, setFeat] = useState<Article[]>([])
  const [q, setQ] = useState(''); const [stats, setStats] = useState<Stats | null>(null); const [cfg, setCfg] = useState<PublisherSettings>({})
  const [news, setNews] = useState<NewsItem[]>([]); const [journals, setJournals] = useState<Journal[]>([])
  useEffect(() => {
    getIssues().then(setIssues); getFeatured().then(setFeat)
    getStats().then(setStats); getPublisherSettings().then(setCfg); getNews({ limit: 3 }).then(setNews); getJournals().then(setJournals)
  }, [])
  function search(e: FormEvent) { e.preventDefault(); history.push(`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`) }
  const visible = cfg.stats_visible ?? DEFAULT_VISIBLE
  const shown = STAT_DEFS.filter(([k]) => visible.includes(k) && stats && stats[k] != null && (Number(stats[k]) > 0 || k === 'articles' || k === 'journals'))

  return (<Layout>
    <section className="hero">
      <div className="logo-mark" aria-hidden="true"><img src="/koaster-logo.jpg" alt="" loading="eager"/></div>
      <div className="wrap hero-in">
        <span className="pill">Open for submissions</span>
        <h1>A Meeting Coast where Languages, Cultures, Disciplines, Edu-tech and Ideas Converge.</h1>
        <p className="lead">An International Multilingual Journal of Interdisciplinary Scholarship </p>
        <form className="pt-search" role="search" onSubmit={search}>
          <label className="sr" htmlFor="hero-q">Search for articles</label>
          <input id="hero-q" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search for articles..."/>
          <button className="btn gold">Search</button>
        </form>
        <p className="pt-adv"><Link to="/advanced-search" className="lnk">Advanced Search</Link></p>
        <div className="row"><Link to="/submit" className="btn gold">Submit Your Work</Link><Link to="/issues" className="btn ghost">Explore Issues</Link></div>
      </div></section>

    {shown.length > 0 && (
      <section className="pt-stats wrap" aria-label="Publishing statistics">
        {shown.map(([k, label]) => <div key={k}><b>{compact(Number(stats![k]))}</b><span>{label}</span></div>)}
      </section>)}

    <section className="features wrap">{features.map(([i, t, d]) => <article key={t}><span className="ico">{i}</span><h3>{t}</h3><p>{d}</p></article>)}</section>

    <section className="wrap pt-shortcuts" aria-label="Main shortcuts">
      {shortcuts.map(([to, t, d, i]) => (
        <Link key={to} to={to} className="card pt-tile"><span className="ico" aria-hidden="true">{i}</span><h3>{t}</h3><p>{d}</p></Link>))}
    </section>

    <section className="about"><div className="wrap"><h2 className="rule">About Koastal Rica</h2>
      <p>A leading international multilingual journal dedicated to advancing knowledge, fostering cross-cultural understanding and promoting innovative research across modern languages, diplomatic studies, linguistics, cultural studies and education technology.</p></div></section>
    <section className="wrap block"><h2>Recent issues</h2><div className="grid">
      {issues.map(i => <Link key={i.id} to="/issues" className="card"><small>Vol. {i.volume}, No. {i.number}</small><h3>{i.title_en}</h3><p>{i.year}</p></Link>)}</div>
      <h2 className="sp">Featured publications</h2>
      {feat.length ? <div className="grid">{feat.map(a => <article key={a.id} className="card"><small>{a.doi ?? 'Article'}</small><h3>{a.title_en}</h3><p>{a.authors_text}</p></article>)}</div>
        : <p className="muted">Featured articles will appear here once the first issue is published.</p>}

      <div className="pt-headrow sp"><h2>News &amp; Announcements</h2><Link to="/news" className="lnk">All announcements</Link></div>
      {news.length ? <div className="grid">{news.map(n => <NewsCard key={n.id} n={n}/>)}</div> : <p className="muted">No announcements have been published yet.</p>}

      {journals.length > 0 && <>
        <div className="pt-headrow sp"><h2>Journals</h2><Link to="/journals" className="lnk">Browse all journals</Link></div>
        <div className="grid">{journals.slice(0, 6).map(j => (
          <Link key={j.id} to={`/journals/${j.slug}`} className="card"><small>{j.subject_area ?? 'Journal'}</small><h3>{j.title}</h3><p>{j.description ?? ''}</p></Link>))}</div></>}
    </section></Layout>)
}
