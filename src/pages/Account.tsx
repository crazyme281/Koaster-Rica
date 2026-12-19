import { FormEvent, useEffect, useState } from 'react'
import Layout from '../components/Layout'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
export function ResetPassword() {
  const { user, loading } = useAuth(); const [msg, setMsg] = useState('')
  async function go(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const pw = String(new FormData(e.currentTarget).get('password'))
    const { error } = await supabase.auth.updateUser({ password: pw }); setMsg(error ? error.message : 'Password updated. You can now go to your dashboard.')
  }
  return (<Layout><section className="wrap page narrow"><h1>Set a new password</h1>
    {!loading && !user ? <p>This reset link is invalid or has expired. Request a new one from the sign-in page.</p> :
    <form onSubmit={go}><label>New password<input name="password" type="password" minLength={8} autoComplete="new-password" required/></label>
      <button className="btn gold">Update password</button>{msg && <p role="status">{msg}</p>}</form>}</section></Layout>)
}
export function Profile() {
  const { user, profile, reload } = useAuth(); const [msg, setMsg] = useState('')
  const [f, setF] = useState({ full_name: '', affiliation: '', orcid: '', country: '', preferred_language: 'en' })
  useEffect(() => { if (profile) setF({ full_name: profile.full_name, affiliation: profile.affiliation ?? '', orcid: profile.orcid ?? '', country: profile.country ?? '', preferred_language: profile.preferred_language }) }, [profile])
  async function save(e: FormEvent) {
    e.preventDefault(); if (!user) return
    const { error } = await supabase.from('profiles').update({ ...f, affiliation: f.affiliation || null, orcid: f.orcid || null, country: f.country || null }).eq('id', user.id)
    setMsg(error ? error.message : 'Profile saved.'); if (!error) reload()
  }
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (<><section className="wrap page narrow"><h1>My profile</h1><form onSubmit={save}>
    <label>Full name<input value={f.full_name} onChange={set('full_name')} required/></label>
    <label>Affiliation<input value={f.affiliation} onChange={set('affiliation')}/></label>
    <label>ORCID (0000-0000-0000-0000)<input value={f.orcid} onChange={set('orcid')} pattern="\d{4}-\d{4}-\d{4}-\d{3}[\dX]"/></label>
    <label>Country<input value={f.country} onChange={set('country')}/></label>
    <label>Preferred language<select value={f.preferred_language} onChange={set('preferred_language')}><option value="en">English</option><option value="fr">Français</option></select></label>
    <button className="btn gold">Save profile</button>{msg && <p role="status">{msg}</p>}</form></section></>)
}
