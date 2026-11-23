import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
if (!url || !key) console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY (see .env.example)')
export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing')
export type Issue = { id: string; title_en: string; title_fr: string | null; volume: number; number: number; year: number }
export type Article = { id: string; title_en: string; title_fr: string | null; authors_text: string; doi: string | null }
export async function getIssues(limit = 3): Promise<Issue[]> {
  const { data } = await supabase.from('issues').select('id,title_en,title_fr,volume,number,year').order('year', { ascending: false }).order('volume', { ascending: false }).limit(limit)
  return (data as Issue[]) ?? []
}
export async function getFeatured(limit = 3): Promise<Article[]> {
  const { data } = await supabase.from('articles').select('id,title_en,title_fr,authors_text,doi').order('published_at', { ascending: false }).limit(limit)
  return (data as Article[]) ?? []
}
