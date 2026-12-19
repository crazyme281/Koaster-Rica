import { supabase } from './supabase'

export type Highlight = { icon: string; title: string; text: string }
export type Journal = {
  id: string; slug: string; title: string; abbreviation: string | null
  issn_print: string | null; issn_online: string | null; subject_area: string | null
  tagline: string | null; description: string | null; aims_scope: string | null
  instructions_for_authors: string | null; history: string | null; publishing_policies: string | null
  contact_email: string | null; editorial_office: string | null; logo_url: string | null
  open_access: boolean; frequency: string | null; highlights: Highlight[] | null; status: string
  category_id: string | null; launched_year: number | null; publisher: string | null; peer_review_model: string | null
  publication_ethics: string | null; website_url: string | null; keywords: string[] | null
  operating_status: 'active' | 'inactive' | 'discontinued'; owner_id: string | null
}
export type NewsItem = {
  id: string; journal_id: string | null; kind: string; title: string; summary: string | null
  body: string | null; image_url: string | null; status: string; published_at: string | null
}
export type Member = {
  id: string; role: string; full_name: string; academic_title: string | null; affiliation: string | null
  country: string | null; biography: string | null; research_interests: string | null
  orcid: string | null; photo_url: string | null; position: number
}
export type IndexRec = {
  id: string; organization?: string; service?: string; coverage_status: string
  coverage_start: string | null; coverage_end: string | null; verified_on: string; official_url: string | null
}
export type Apc = {
  id: string; article_type: string; fee: number; currency: string
  waiver_policy: string | null; discount_policy: string | null; payment_instructions: string | null
}
export type Award = { id: string; title: string; awarding_body: string | null; year: number | null; description: string | null; url: string | null }
export type Section = { id: string; name: string; description: string | null; position: number }
export type Collection = {
  id: string; kind: string; title: string; description: string | null; editorial_info: string | null
  deadline: string | null; status: string
}
export type IssueRow = {
  id: string; volume: number; number: number; year: number; title_en: string
  title_fr: string | null; description_en: string | null; published_at: string | null; archived: boolean
}
export type ArticleHit = {
  id: string; title_en: string; title_fr: string | null; abstract_en: string | null; authors_text: string
  doi: string | null; category: string | null; keywords: string[]; published_at: string
  view_count: number; download_count: number; citation_count: number; access_type: string
  pdf_path: string | null; journal_id: string; journal_slug: string; journal_title: string
  journal_abbr: string | null; volume: number | null; issue_number: number | null; issue_year: number | null
  total_count: number
}
export type Stats = {
  articles: number; views: number; downloads: number; journals: number; issues: number
  authors: number | null; published_authors: number; editorial_members: number
  countries: number; indexed_journals: number
}
export type PublisherSettings = {
  hero_title?: string; hero_text?: string; about?: string; mission?: string; open_access_policy?: string
  research_ethics?: string; editorial_standards?: string; contact?: string; partnerships?: string
  stats_visible?: string[]
}

export const MEMBER_ROLES: [string, string][] = [
  ['editor_in_chief', 'Editor-in-Chief'], ['associate_editor', 'Associate Editors'],
  ['board_member', 'Editorial Board Members'], ['advisory_board', 'Advisory Board'],
  ['guest_editor', 'Guest Editors'], ['editorial_office', 'Editorial Office']]
export const NEWS_KINDS: [string, string][] = [
  ['news', 'News'], ['call_for_papers', 'Call for papers'], ['special_issue', 'Special issue'],
  ['conference', 'Conference'], ['appointment', 'Editorial appointment'], ['policy', 'Policy update'],
  ['announcement', 'Announcement']]
export const kindLabel = (k: string) => NEWS_KINDS.find(x => x[0] === k)?.[1] ?? k
export const COLLECTION_KINDS: [string, string][] = [
  ['special_issue', 'Special Issues'], ['research', 'Research Collections'],
  ['thematic', 'Thematic Collections'], ['conference', 'Conference Collections']]

export async function getJournals(): Promise<Journal[]> {
  const { data } = await supabase.from('journals').select('*').eq('status', 'published').order('title')
  return (data as Journal[]) ?? []
}
export async function getJournalBySlug(slug: string): Promise<Journal | null> {
  const { data } = await supabase.from('journals').select('*').eq('slug', slug).maybeSingle()
  return (data as Journal) ?? null
}
export async function getStats(journalId?: string): Promise<Stats | null> {
  const { data, error } = await supabase.rpc('public_statistics', { p_journal: journalId ?? null })
  return error ? null : (data as Stats)
}
export async function getPublisherSettings(): Promise<PublisherSettings> {
  const { data } = await supabase.from('journal_settings').select('value').eq('key', 'publisher').maybeSingle()
  return (data?.value as PublisherSettings) ?? {}
}
export async function getNews(o: { journalId?: string; kind?: string; limit?: number } = {}): Promise<NewsItem[]> {
  let q = supabase.from('journal_news').select('*').eq('status', 'published').order('published_at', { ascending: false }).limit(o.limit ?? 50)
  if (o.journalId) q = q.eq('journal_id', o.journalId)
  if (o.kind) q = q.eq('kind', o.kind)
  const { data } = await q
  return (data as NewsItem[]) ?? []
}
export async function getByJournal<T>(table: string, journalId: string, order: string, extra?: (q: any) => any): Promise<T[]> {
  let q: any = supabase.from(table).select('*').eq('journal_id', journalId).order(order)
  if (extra) q = extra(q)
  const { data } = await q
  return (data as T[]) ?? []
}

export type SearchParams = {
  q?: string; journal?: string; type?: string; author?: string; keyword?: string; from?: string; to?: string
  volume?: string; issue?: string; doi?: string; subject?: string; access?: string; section?: string
  collection?: string; collection_kind?: string; sort?: string; page?: number
}
export const PAGE_SIZE = 10
export async function searchArticles(p: SearchParams, size = PAGE_SIZE): Promise<{ rows: ArticleHit[]; total: number; error?: string }> {
  const n = (v?: string) => (v && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : null)
  const s = (v?: string) => (v && v.trim() !== '' ? v.trim() : null)
  const { data, error } = await supabase.rpc('search_articles', {
    p_q: s(p.q), p_journal: s(p.journal), p_type: s(p.type), p_author: s(p.author), p_keyword: s(p.keyword),
    p_from: s(p.from), p_to: s(p.to), p_volume: n(p.volume), p_issue: n(p.issue), p_doi: s(p.doi),
    p_subject: s(p.subject), p_access: s(p.access), p_section: s(p.section), p_collection: s(p.collection),
    p_collection_kind: s(p.collection_kind), p_sort: p.sort || 'relevance', p_limit: size,
    p_offset: ((p.page ?? 1) - 1) * size })
  if (error) return { rows: [], total: 0, error: error.message }
  const rows = (data as ArticleHit[]) ?? []
  return { rows, total: rows.length ? Number(rows[0].total_count) : 0 }
}

export const pdfUrl = (path: string) => supabase.storage.from('articles').getPublicUrl(path).data.publicUrl
export const track = (id: string, kind: 'view' | 'download') => { void supabase.rpc('track_article', { p_id: id, p_kind: kind }) }
export const doiUrl = (doi: string) => `https://doi.org/${doi}`
export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : ''
export const fmtMoney = (n: number, cur: string) => {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur }).format(n) } catch { return `${cur} ${n}` }
}
export const compact = (n: number) => new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n)

/* ---------------------------------------------------------------- journal directory */
export type Metric = { id: string; metric: string; value: number; metric_year: number | null; source: string; source_url: string | null; verified_on: string }
export const METRIC_LABELS: Record<string, string> = {
  impact_factor: 'Impact Factor', citescore: 'CiteScore', first_decision_days: 'Submission to first decision',
  acceptance_to_publication_days: 'Acceptance to publication', average_review_days: 'Average review time' }
export const metricText = (key: string, v: number | null | undefined) =>
  v == null ? '—' : key.endsWith('_days') ? `${Number(v)} days` : String(Number(v))
export type DirRow = {
  id: string; slug: string; title: string; abbreviation: string | null; logo_url: string | null; issn_print: string | null; issn_online: string | null
  subject_area: string | null; category_id: string | null; category_name: string | null; open_access: boolean; frequency: string | null
  launched_year: number | null; publisher: string | null; peer_review_model: string | null; operating_status: string; description: string | null
  aims_excerpt: string | null; article_count: number; editor_in_chief: string | null; impact_factor: number | null; citescore: number | null
  first_decision_days: number | null; acceptance_to_publication_days: number | null; average_review_days: number | null
  apc_min: number | null; apc_max: number | null; apc_currency: string | null; indexing: string[]; total_count: number
}
export type Facets = { total_active: number; categories: { id: string; name: string; count: number }[]; indexing: { name: string; count: number }[]; frequencies: string[] }
export type DirParams = {
  q?: string; category?: string; indexing?: string; open_access?: string; fee?: string; has_if?: boolean; has_cs?: boolean
  status?: string; frequency?: string; sort?: string; page?: number
}
export const DIR_PAGE = 12
export async function getDirectory(p: DirParams): Promise<{ rows: DirRow[]; total: number; error?: string }> {
  const s = (v?: string) => (v && v.trim() ? v.trim() : null)
  const { data, error } = await supabase.rpc('directory_journals', {
    p_q: s(p.q), p_category: s(p.category), p_indexing: s(p.indexing), p_open_access: p.open_access === 'true' ? true : p.open_access === 'false' ? false : null,
    p_fee: s(p.fee), p_has_if: !!p.has_if, p_has_cs: !!p.has_cs, p_status: p.status ?? 'active', p_frequency: s(p.frequency),
    p_sort: p.sort || 'name', p_limit: DIR_PAGE, p_offset: ((p.page ?? 1) - 1) * DIR_PAGE })
  if (error) return { rows: [], total: 0, error: error.message }
  const rows = ((data as DirRow[]) ?? []).map(r => ({ ...r, article_count: Number(r.article_count), total_count: Number(r.total_count) }))
  return { rows, total: rows.length ? rows[0].total_count : 0 }
}
export async function getFacets(): Promise<Facets | null> {
  const { data, error } = await supabase.rpc('directory_facets')
  return error ? null : (data as Facets)
}
export const feeText = (lo: number | null, hi: number | null, cur: string | null) =>
  lo == null || hi == null || !cur ? 'Not published' : hi === 0 ? 'Free to publish' : lo === hi ? fmtMoney(lo, cur) : `${fmtMoney(lo, cur)} – ${fmtMoney(hi, cur)}`
export const NOT_AN_INDEX = ['crossref', 'google scholar']

export type Rec = {
  id: string; slug: string; title: string; abbreviation: string | null; logo_url: string | null; subject_area: string | null; category_name: string | null
  aims_excerpt: string | null; open_access: boolean; match_pct: number; matched_terms: string[]; indexing: string[]
  apc_min: number | null; apc_max: number | null; apc_currency: string | null; has_guidelines: boolean; website_url: string | null; frequency: string | null
}
export async function recommend(f: { title: string; abstract: string; keywords: string; category: string }): Promise<{ rows: Rec[]; error?: string }> {
  const { data, error } = await supabase.rpc('recommend_journals', { p_title: f.title || null, p_abstract: f.abstract || null, p_keywords: f.keywords || null, p_category: f.category || null, p_limit: 8 })
  return error ? { rows: [], error: error.message } : { rows: (data as Rec[]) ?? [] }
}
export async function logRecommendation(category: string, terms: number, recs: Rec[]): Promise<string | null> {
  const { data, error } = await supabase.rpc('log_recommendation', { p_category: category || null, p_terms: terms, p_results: recs.map(r => ({ journal_id: r.id, match: r.match_pct })) })
  return error ? null : (data as string)
}
export const logClick = (id: string | null, journal: string) => { if (id) void supabase.rpc('log_recommendation_click', { p_id: id, p_journal: journal }) }

export async function getCategories(): Promise<{ id: string; name: string }[]> {
  const { data } = await supabase.from('journal_categories').select('id,name').order('position')
  return (data as { id: string; name: string }[]) ?? []
}
export type Stage = { id: string; position: number; title: string; description: string }
export async function getStages(journalId?: string): Promise<{ rows: Stage[]; own: boolean }> {
  if (journalId) {
    const own = await supabase.from('editorial_process_stages').select('*').eq('journal_id', journalId).order('position')
    if (own.data && own.data.length) return { rows: own.data as Stage[], own: true }
  }
  const { data } = await supabase.from('editorial_process_stages').select('*').is('journal_id', null).order('position')
  return { rows: (data as Stage[]) ?? [], own: false }
}

/* ---------------------------------------------------------------- image upload (bucket "media", staff only) */
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
export const IMAGE_MAX = 3 * 1024 * 1024
export async function uploadImage(file: File, folder: string): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error('Choose a PNG, JPEG, WebP or GIF image.')
  if (file.size > IMAGE_MAX) throw new Error('The image is larger than 3 MB.')
  const ext = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]
  const path = `${folder}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('media').upload(path, file, { contentType: file.type, cacheControl: '31536000', upsert: false })
  if (error) throw new Error(error.message)
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl
}

/* ---------------------------------------------------------------- invoices */
export type InvoiceItem = {
  id: string; position: number; title: string; details: string | null; qty_label: string | null; quantity: number
  price: number | null; price_note: string | null; line_total: number; total_note: string | null
}
export type Invoice = {
  id: string; invoice_no: string; journal_id: string | null; issued_on: string; bill_to_lines: string; currency: string; total: number
  status: 'unpaid' | 'paid' | 'void'; paid_on: string | null; issuer: Record<string, string>; payment: Record<string, string>
  thank_you: string | null; due_business_days: number | null; created_at: string
}
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
function below1000(n: number): string {
  if (n < 20) return ONES[n]
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '')
  return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${below1000(n % 100)}` : ''}`
}
export function numberWords(n: number): string {
  if (n === 0) return 'zero'
  const units = ['', ' thousand', ' million', ' billion', ' trillion']
  const parts: string[] = []
  let i = 0; let lowest = -1
  while (n > 0 && i < units.length) { const chunk = n % 1000; if (chunk) { if (lowest < 0) lowest = chunk; parts.unshift(below1000(chunk) + units[i]) } n = Math.floor(n / 1000); i++ }
  const text = parts.join(', ')
  // British style: "one thousand, two hundred and fifty" but "one thousand and five"
  return parts.length > 1 && lowest < 100 ? text.replace(/, (?=[^,]*$)/, ' and ') : text
}
const CUR_WORDS: Record<string, [string, string]> = { NGN: ['naira', 'kobo'], USD: ['dollars', 'cents'], EUR: ['euros', 'cents'], GBP: ['pounds', 'pence'], GHS: ['cedis', 'pesewas'], ZAR: ['rand', 'cents'], KES: ['shillings', 'cents'] }
export function amountInWords(amount: number, currency: string): string {
  const [major, minor] = CUR_WORDS[currency] ?? [currency, 'cents']
  const whole = Math.floor(amount + 1e-9); const cents = Math.round((amount - whole) * 100)
  const text = `${numberWords(whole)} ${major}${cents ? ` and ${numberWords(cents)} ${minor}` : ''} only`
  return text.charAt(0).toUpperCase() + text.slice(1)
}
