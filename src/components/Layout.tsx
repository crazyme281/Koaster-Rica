import { IonPage, IonContent } from '@ionic/react'
import { NavLink, useHistory } from 'react-router-dom'
import { FormEvent, ReactNode, useState } from 'react'
import LogoPair from './LogoPair'
import { useAuth } from '../lib/auth'

const links = [
  ['/', 'Home'], ['/journals', 'Journals'], ['/issues', 'Issues'], ['/journal-finder', 'Journal Finder'],
  ['/editorial-process', 'Editorial Process'], ['/news', 'News'], ['/about', 'About'], ['/guidelines', 'Author Guidelines']]

export default function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [q, setQ] = useState('')
  const { user, roles, signOut } = useAuth()
  const history = useHistory()

  function go(e: FormEvent) {
    e.preventDefault()
    setSearching(false)
    history.push(`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`)
  }

  return (<IonPage><IonContent fullscreen className="app-bg">
    <a href="#main" className="skip">Skip to content</a>
    <header className="top"><div className="bar">
      <NavLink to="/" className="brand" aria-label="Koastal Rica home"><LogoPair/>
        <span><b>Koastal Rica</b><small>International Multilingual Journal</small></span></NavLink>
      <div className="bar-actions">
        <button type="button" className="icon-btn" aria-label="Search articles" aria-expanded={searching} aria-controls="global-search"
          onClick={() => setSearching(!searching)}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        </button>
        {!user && <NavLink exact to="/login" className="btn gold sm bar-signin">Sign in</NavLink>}
        <button className="burger" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>☰</button>
      </div>
      <nav className={open ? 'open' : ''} aria-label="Main" onClick={() => setOpen(false)}>
        {links.map(([to, t]) => <NavLink key={to} exact to={to} activeClassName="on">{t}</NavLink>)}
        {user ? (<>
          <NavLink exact to="/dashboard" activeClassName="on">Dashboard</NavLink>
          {roles.includes('admin') && <NavLink exact to="/admin" activeClassName="on">Admin</NavLink>}
          <NavLink exact to="/profile" activeClassName="on">Profile</NavLink>
          <button className="linkbtn" onClick={signOut}>Sign out</button>
          <NavLink to="/submit" className="btn gold sm">Submit</NavLink></>) : (<>
          <NavLink to="/register" className="btn gold sm">Register</NavLink></>)}
      </nav></div>
      {searching && (
        <form id="global-search" className="gsearch" role="search" onSubmit={go}>
          <div className="wrap gsearch-in">
            <label className="sr" htmlFor="gs-q">Search for articles</label>
            <input id="gs-q" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search for articles..."/>
            <button className="btn gold sm">Search</button>
            <NavLink to="/advanced-search" className="lnk" onClick={() => setSearching(false)}>Advanced search</NavLink>
          </div>
        </form>)}
    </header>
    <main id="main">{children}</main>
    <footer className="foot"><div className="wrap cols">
      <div><LogoPair size="lg"/><br/><b className="serif">Koastal Rica</b><p>International Multilingual Journal of Interdisciplinary Scholarship</p></div>
      <div><h4>Journal</h4><NavLink to="/about">About</NavLink><NavLink to="/issues">Issues archive</NavLink><NavLink to="/guidelines">Author guidelines</NavLink><NavLink to="/journals">Browse journals</NavLink></div>
      <div><h4>Authors</h4><NavLink to="/submit">Submit a manuscript</NavLink><NavLink to="/guidelines">Review process</NavLink><NavLink to="/editorial-process">Editorial process</NavLink><NavLink to="/journal-finder">Journal finder</NavLink><NavLink to="/advanced-search">Advanced search</NavLink></div>
      <div><h4>Contact</h4><a href="mailto:koastalrica@gmail.com">koastalrica@gmail.com</a><NavLink to="/news">News &amp; announcements</NavLink></div></div>
      <p className="copy">© 2026 Koastal Rica · Open for submissions in English and French</p></footer>
  </IonContent></IonPage>)
}
