import { FormEvent, useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { IonPage, IonContent } from '@ionic/react'
import { Link, useHistory } from 'react-router-dom'
import { supabase } from '../lib/supabase'
export default function Login({ initial = 'in' }: { initial?: 'in' | 'up' }) {
  const history = useHistory()
  const { user } = useAuth()
  useEffect(() => { if (user) history.replace('/dashboard') }, [user, history])
  const [mode, setMode] = useState<'in' | 'up'>(initial)
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  async function go(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg('')
    const f = new FormData(e.currentTarget); const email = String(f.get('email')); const password = String(f.get('password'))
    const { error } = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + '/login', data: { full_name: String(f.get('name') ?? ''), preferred_language: navigator.language.startsWith('fr') ? 'fr' : 'en' } } })
    setBusy(false)
    if (error) return setMsg(error.message)
    if (mode === 'up') return setMsg('Account created. Check your email to confirm, then sign in.')
    // redirect to /dashboard is handled by the effect above
  }
  async function reset() {
    const email = (document.getElementById('email') as HTMLInputElement)?.value
    if (!email) return setMsg('Enter your email first, then choose Forgot password.')
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/reset-password' })
    setMsg(error ? error.message : 'Password reset link sent to your email.')
  }
  return (<IonPage><IonContent fullscreen><div className="login-bg">
    <img className="gem gem-l" src="/diamond-left.jpg" alt="" aria-hidden="true"/><img className="gem gem-r" src="/diamond-right.jpg" alt="" aria-hidden="true"/>
    <div className="login-brand"><div className="logo-mark login-mark" aria-hidden="true"><img src="/koaster-logo.jpg" alt=""/></div>
      <p className="login-tag">A Meeting Coast Where Languages, Cultures, Disciplines, Edu-Tech and Ideas Converge.</p></div>
    <Link to="/" className="login-home">← Back to journal</Link>
    <form className="glass" onSubmit={go} aria-labelledby="lt">
      <h1 id="lt">{mode === 'in' ? 'Sign in' : 'Create an account'}</h1>
      <p className="sub">{mode === 'in' ? 'Access your submissions and reviews.' : 'Register to submit and track manuscripts.'}</p>
      {mode === 'up' && <label>Full name<input name="name" autoComplete="name" required/></label>}
      <label>Email<input id="email" name="email" type="email" autoComplete="email" required/></label>
      <label>Password<input name="password" type="password" minLength={8} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required/></label>
      <button className="btn gold" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
      {msg && <p role="status" className="note">{msg}</p>}
      <div className="alt">
        {mode === 'in' && <button type="button" onClick={reset}>Forgot password?</button>}
        <button type="button" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg('') }}>{mode === 'in' ? 'New author? Create an account' : 'Have an account? Sign in'}</button>
      </div>
    </form></div></IonContent></IonPage>)
}
