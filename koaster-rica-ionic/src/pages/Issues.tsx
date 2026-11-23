import { useEffect, useState } from 'react'
import Layout from '../components/Layout'
import { getIssues, Issue } from '../lib/supabase'
export default function Issues() {
  const [list, setList] = useState<Issue[]>([])
  useEffect(() => { getIssues(50).then(setList) }, [])
  return (<Layout><section className="wrap page"><h1>Issues archive</h1><div className="grid">
    {list.map(i => <article key={i.id} className="card"><small>Vol. {i.volume}, No. {i.number}</small><h3>{i.title_en}</h3><p>{i.year}</p></article>)}</div></section></Layout>)
}
