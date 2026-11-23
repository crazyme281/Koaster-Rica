import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
const stages = ['Received', 'Editorial screening', 'Peer review', 'Revision', 'Decision', 'Publication']
export const About = () => (<Layout><section className="wrap page"><h1>About the journal</h1>
  <p>Koaster Rica is published by the Department of Modern Languages and Diplomatic Studies at the University of Calabar. Every article carries its title and abstract in two languages, and every manuscript goes through double-blind peer review.</p></section></Layout>)
export const Guidelines = () => (<Layout><section className="wrap page"><h1>Author guidelines</h1>
  <p>Submit in English or French, with a title and abstract in the other language. Research articles run 6,000–9,000 words, review articles 4,000–7,000, case studies 2,000–4,000, and book reviews 1,000–1,500.</p>
  <h2>Review stages</h2><ol className="stages">{stages.map(s => <li key={s}>{s}</li>)}</ol>
  <Link to="/submit" className="btn gold">Start a submission</Link></section></Layout>)
