import { createContext, ReactNode, useContext, useEffect, useState } from 'react'
import { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase'
export type Role = 'author' | 'reviewer' | 'editor' | 'admin'
export type Profile = { id: string; full_name: string; affiliation: string | null; orcid: string | null; country: string | null; preferred_language: 'en' | 'fr' }
type Ctx = { user: User | null; profile: Profile | null; roles: Role[]; loading: boolean; signOut: () => Promise<void>; reload: () => void }
const AuthCtx = createContext<Ctx>({ user: null, profile: null, roles: [], loading: true, signOut: async () => {}, reload: () => {} })
export const useAuth = () => useContext(AuthCtx)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null); const [ready, setReady] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null); const [roles, setRoles] = useState<Role[]>([]); const [tick, setTick] = useState(0)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])
  const uid = session?.user.id
  useEffect(() => {
    if (!uid) { setProfile(null); setRoles([]); setLoadedFor(null); return }
    Promise.all([supabase.from('profiles').select('*').eq('id', uid).maybeSingle(), supabase.from('user_roles').select('role').eq('user_id', uid)])
      .then(([p, r]) => { setProfile((p.data as Profile) ?? null); setRoles(((r.data ?? []) as { role: Role }[]).map(x => x.role)) })
      .finally(() => setLoadedFor(uid))
  }, [uid, tick])
  return (<AuthCtx.Provider value={{ user: session?.user ?? null, profile, roles, loading: !ready || (!!uid && loadedFor !== uid),
    signOut: async () => { await supabase.auth.signOut() }, reload: () => setTick(t => t + 1) }}>{children}</AuthCtx.Provider>)
}
