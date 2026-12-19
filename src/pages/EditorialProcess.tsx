import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import { Empty } from '../components/PortalBits'
import { getStages, Stage } from '../lib/portal'

export function StageList({ journalId }: { journalId?: string }) {
  const [stages, setStages] = useState<Stage[] | null>(null)
  useEffect(() => { getStages(journalId).then(r => setStages(r.rows)) }, [journalId])
  if (!stages) return <p role="status">Loading…</p>
  if (!stages.length) return <Empty>The editorial process has not been published yet.</Empty>
  return (<ol className="pt-steps">{stages.map((s, i) => (
    <li key={s.id}><span className="pt-step-n" aria-hidden="true">{i + 1}</span><div><h3>{s.title}</h3><p>{s.description}</p></div></li>))}</ol>)
}

export default function EditorialProcess() {
  return (<Layout><section className="wrap page"><h1>Editorial Process</h1>
    <p className="lead">How a manuscript moves from submission to publication.</p>
    <StageList/>
    <div className="row"><Link to="/submit" className="btn gold">Start a submission</Link><Link to="/guidelines" className="btn ghost">Author guidelines</Link></div>
  </section></Layout>)
}
