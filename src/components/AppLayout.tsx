import { IonPage, IonContent } from '@ionic/react'
import { NavLink, Link } from 'react-router-dom'
import { ReactNode, useState } from 'react'
import LogoPair from './LogoPair'
import { useAuth } from '../lib/auth'

function NavIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const { roles, profile, signOut } = useAuth()

  const name = profile?.full_name?.trim() || 'My account'
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0])
      .join('')
      .toUpperCase() || 'U'

  return (
    <IonPage>
      <IonContent fullscreen className="app-light">
        <a href="#app-main" className="skip">Skip to content</a>

        <div className={open ? 'app-shell menu-open' : 'app-shell'}>
          <aside className="app-side" id="app-side">
            <Link to="/dashboard" className="app-brand" aria-label="Koastal Rica dashboard">
              <LogoPair />
              <b>Koastal Rica</b>
              <small>Editorial workspace</small>
            </Link>

            <nav className="app-nav" aria-label="Application" onClick={() => setOpen(false)}>
              <NavLink exact to="/dashboard" activeClassName="on">
                <NavIcon>
                  <rect x="4" y="4" width="6.5" height="6.5" rx="1" />
                  <rect x="13.5" y="4" width="6.5" height="6.5" rx="1" />
                  <rect x="4" y="13.5" width="6.5" height="6.5" rx="1" />
                  <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" />
                </NavIcon>
                Dashboard
              </NavLink>

              <NavLink exact to="/submit" activeClassName="on">
                <NavIcon>
                  <path d="M21 3L3 11l7 3 3 7z" />
                  <path d="M10 14L21 3" />
                </NavIcon>
                Submit manuscript
              </NavLink>

              {roles.includes('admin') && (
                <NavLink exact to="/admin" activeClassName="on">
                  <NavIcon>
                    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
                    <path d="M9 12l2 2 4-4" />
                  </NavIcon>
                  Administration
                </NavLink>
              )}

              <NavLink exact to="/profile" activeClassName="on">
                <NavIcon>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
                </NavIcon>
                My profile
              </NavLink>

              <NavLink exact to="/invoices" activeClassName="on">
                <NavIcon>
                  <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
                  <path d="M9 8h6M9 12h6" />
                </NavIcon>
                Invoices
              </NavLink>

              <NavLink exact to="/journals" activeClassName="on">
                <NavIcon>
                  <path d="M4 5a2 2 0 012-2h12v16H6a2 2 0 00-2 2z" />
                  <path d="M8 7h6M8 11h6" />
                </NavIcon>
                Journals &amp; public site
              </NavLink>

              <button className="app-signout" onClick={() => { void signOut() }}>
                <NavIcon>
                  <path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />
                </NavIcon>
                Sign out
              </button>
            </nav>

            <p className="app-tagline">Knowledge Beyond Borders</p>
          </aside>

          <div className="app-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />

          <div className="app-content">
            <header className="app-top">
              <button
                className="app-burger"
                aria-expanded={open}
                aria-controls="app-side"
                aria-label="Toggle application menu"
                onClick={() => setOpen(!open)}
              >
                <NavIcon>
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </NavIcon>
              </button>

              <Link to="/profile" className="app-user" aria-label="My profile">
                <span className="app-user-av" aria-hidden="true">{initials}</span>
                <span className="app-user-name">{name}</span>
              </Link>
            </header>

            <main id="app-main" className="app-main">
              {children}
            </main>
          </div>
        </div>
      </IonContent>
    </IonPage>
  )
}