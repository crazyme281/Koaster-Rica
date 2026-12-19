import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Layout from '../components/Layout'
import { Empty, Prose } from '../components/PortalBits'
import { fmtDate, getNews, kindLabel, NEWS_KINDS, NewsItem } from '../lib/portal'
import { supabase } from '../lib/supabase'

export function NewsCard({ n, base = '/news' }: { n: NewsItem; base?: string }) {
  return (
    <Link to={`${base}/${n.id}`} className="card pt-news">
      {n.image_url && <img src={n.image_url} alt="" loading="lazy"/>}
      <small>{kindLabel(n.kind)} · {fmtDate(n.published_at)}</small>
      <h3>{n.title}</h3>
      {n.summary && <p>{n.summary}</p>}
      <span className="lnk">Read more<span className="sr">: {n.title}</span></span>
    </Link>)
}

export function NewsList() {
  const [items, setItems] = useState<NewsItem[]>([]); const [kind, setKind] = useState(''); const [done, setDone] = useState(false)
  useEffect(() => { setDone(false); getNews({ kind: kind || undefined }).then(r => { setItems(r); setDone(true) }) }, [kind])
  return (<Layout><section className="wrap page"><h1>News &amp; Announcements</h1>
    <div className="tabs" role="group" aria-label="Filter by type">
      <button type="button" className={kind === '' ? 'on' : ''} onClick={() => setKind('')}>All</button>
      {NEWS_KINDS.map(([k, l]) => <button key={k} type="button" className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}
    </div>
    {items.length ? <div className="grid">{items.map(n => <NewsCard key={n.id} n={n}/>)}</div>
      : <Empty>{done ? 'No announcements found.' : 'Loading…'}</Empty>}
  </section></Layout>)
}

export function NewsDetail() {
  const { id } = useParams<{ id: string }>(); const [n, setN] = useState<NewsItem | null | undefined>(undefined)
  const [journal, setJournal] = useState<{ slug: string; title: string } | null>(null)
  useEffect(() => {
    supabase.from('journal_news').select('*').eq('id', id).maybeSingle().then(async ({ data }) => {
      const item = (data as NewsItem) ?? null; setN(item)
      if (item?.journal_id) { const j = await supabase.from('journals').select('slug,title').eq('id', item.journal_id).maybeSingle(); setJournal(j.data as { slug: string; title: string } | null) }
    })
  }, [id])
  return (<Layout><section className="wrap page narrow">
    {n === undefined ? <p role="status">Loading…</p> : n === null ? <><h1>Announcement not found</h1><Link to="/news" className="btn gold">All announcements</Link></> : <>
      <p className="muted">{kindLabel(n.kind)} · {fmtDate(n.published_at)}{journal && <> · <Link className="lnk" to={`/journals/${journal.slug}`}>{journal.title}</Link></>}</p>
      <h1>{n.title}</h1>
      {n.image_url && <img className="pt-news-img" src={n.image_url} alt=""/>}
      {n.summary && <p className="lead">{n.summary}</p>}
      <Prose text={n.body}/>
      <p><Link to="/news" className="lnk">← All announcements</Link></p></>}
  </section></Layout>)
}
