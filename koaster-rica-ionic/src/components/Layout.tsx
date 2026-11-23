import { IonPage, IonContent } from '@ionic/react'
import { NavLink } from 'react-router-dom'
import { ReactNode, useState } from 'react'
import LogoPair from './LogoPair'
import { useAuth } from '../lib/auth'
const links = [['/', 'Home'], ['/issues', 'Issues'], ['/about', 'About'], ['/guidelines', 'Author Guidelines']]
export default function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false); const { user, roles, signOut } = useAuth()
  return (<IonPage><IonContent fullscreen className="app-bg">
    <a href="#main" className="skip">Skip to content</a>
    <header className="top"><div className="bar">
      <NavLink to="/" className="brand" aria-label="Koaster Rica home"><LogoPair/>
        <span><b>Koaster Rica</b><small>International Bilingual Journal</small></span></NavLink>
      <button className="burger" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>☰</button>
      <nav className={open ? 'open' : ''} onClick={() => setOpen(false)}>
        {links.map(([to, t]) => <NavLink key={to} exact to={to} activeClassName="on">{t}</NavLink>)}
        {user ? (<>
          <NavLink exact to="/dashboard" activeClassName="on">Dashboard</NavLink>
          {roles.includes('admin') && <NavLink exact to="/admin" activeClassName="on">Admin</NavLink>}
          <NavLink exact to="/profile" activeClassName="on">Profile</NavLink>
          <button className="linkbtn" onClick={signOut}>Sign out</button>
          <NavLink to="/submit" className="btn gold sm">Submit</NavLink></>) : (<>
          <NavLink exact to="/login" activeClassName="on">Sign in</NavLink>
          <NavLink to="/register" className="btn gold sm">Register</NavLink></>)}
        </nav></div></header>
    <main id="main">{children}</main>
    <footer className="foot"><div className="wrap cols">
      <div><LogoPair size="lg"/><br/><b className="serif">Koaster Rica</b><p>International Bilingual Journal of Interdisciplinary Scholarship. Published by the Department of Modern Languages and Diplomatic Studies, University of Calabar.</p></div>
      <div><h4>Journal</h4><NavLink to="/about">About</NavLink><NavLink to="/issues">Issues archive</NavLink><NavLink to="/guidelines">Author guidelines</NavLink></div>
      <div><h4>Authors</h4><NavLink to="/submit">Submit a manuscript</NavLink><NavLink to="/guidelines">Review process</NavLink></div>
      <div><h4>Contact</h4><a href="mailto:koasterrica@unical.edu.ng">koasterrica@unical.edu.ng</a><p>Calabar, Nigeria</p></div></div>
      <p className="copy">© 2026 Koaster Rica · Open for submissions in English and French</p></footer>
  </IonContent></IonPage>)
}
