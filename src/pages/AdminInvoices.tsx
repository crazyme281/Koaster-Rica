import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ImageField from '../components/ImageField'
import { fmtDate, Invoice } from '../lib/portal'
import { supabase } from '../lib/supabase'
import { money } from './Invoices'

type Item = { title: string; details: string; qty_label: string; quantity: string; price: string; price_note: string; total_note: string }
const blankItem = (): Item => ({ title: '', details: '', qty_label: '', quantity: '1', price: '', price_note: '', total_note: '' })
const toJson = (items: Item[]) => items.filter(i => i.title.trim()).map(i => ({
  title: i.title.trim(), details: i.details.trim(), qty_label: i.qty_label.trim(), quantity: i.quantity === '' ? 1 : Number(i.quantity),
  price: i.price === '' ? null : Number(i.price), price_note: i.price_note.trim(), total_note: i.total_note.trim() }))
const fromJson = (v: unknown): Item[] => (Array.isArray(v) ? v : []).map((x: Record<string, unknown>) => ({
  title: String(x.title ?? ''), details: String(x.details ?? ''), qty_label: String(x.qty_label ?? ''), quantity: String(x.quantity ?? '1'),
  price: x.price == null ? '' : String(x.price), price_note: String(x.price_note ?? ''), total_note: String(x.total_note ?? '') }))

function ItemsEditor({ items, onChange }: { items: Item[]; onChange: (i: Item[]) => void }) {
  const set = (n: number, k: keyof Item, v: string) => onChange(items.map((it, i) => (i === n ? { ...it, [k]: v } : it)))
  return (<div className="inv-items-ed">
    {items.map((it, n) => (<fieldset key={n} className="pt-adv-grid"><legend>Line {n + 1}</legend>
      <label>Service<input value={it.title} onChange={e => set(n, 'title', e.target.value)} required/></label>
      <label>Quantity label<input value={it.qty_label} onChange={e => set(n, 'qty_label', e.target.value)} placeholder="e.g. 1 or 1 year"/></label>
      <label>Quantity (for the total)<input type="number" min="0" step="0.01" value={it.quantity} onChange={e => set(n, 'quantity', e.target.value)}/></label>
      <label>Unit price<input type="number" min="0" step="0.01" value={it.price} onChange={e => set(n, 'price', e.target.value)}/></label>
      <label>Price text instead<input value={it.price_note} onChange={e => set(n, 'price_note', e.target.value)} placeholder='e.g. Paid (until Dec. 30, 2028)'/></label>
      <label>Total text instead<input value={it.total_note} onChange={e => set(n, 'total_note', e.target.value)}/></label>
      <label className="span2">Included items (one per line)<textarea rows={3} value={it.details} onChange={e => set(n, 'details', e.target.value)}/></label>
      <div className="pt-adv-actions"><button type="button" className="chip" onClick={() => onChange(items.filter((_, i) => i !== n))}>Remove line</button></div></fieldset>))}
    <button type="button" className="btn ghost sm" onClick={() => onChange([...items, blankItem()])}>Add line</button>
    <p className="muted">When "price text" is filled in, that line is shown with the text and adds nothing to the total.</p></div>)
}

function Settings() {
  const [f, setF] = useState<Record<string, any> | null>(null); const [tpl, setTpl] = useState<Item[]>([]); const [msg, setMsg] = useState('')
  useEffect(() => { supabase.from('invoice_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => { if (data) { setF(data); setTpl(fromJson(data.template_items)) } else setF({ issuer: {}, payment: {}, currency: 'NGN', due_business_days: 7, auto_issue: true, thank_you: '' }) }) }, [])
  if (!f) return <p role="status">Loading…</p>
  const issuer = (k: string, v: string) => setF({ ...f, issuer: { ...f.issuer, [k]: v } })
  const payment = (k: string, v: string) => setF({ ...f, payment: { ...f.payment, [k]: v } })
  async function save(e: FormEvent) {
    e.preventDefault(); setMsg('')
    const { error } = await supabase.from('invoice_settings').upsert({ id: 1, issuer: f!.issuer, payment: f!.payment, currency: String(f!.currency || 'NGN').toUpperCase(), due_business_days: Number(f!.due_business_days) || 7,
      thank_you: f!.thank_you || null, auto_issue: !!f!.auto_issue, template_items: toJson(tpl) })
    setMsg(error ? error.message : 'Invoice settings saved.')
  }
  return (<form onSubmit={save}><h3>Company on the invoice</h3>
    <div className="formrow">
      <label>Company name<input value={f.issuer.company_name ?? ''} onChange={e => issuer('company_name', e.target.value)} required/></label>
      <label>Website<input value={f.issuer.website ?? ''} onChange={e => issuer('website', e.target.value)}/></label>
      <label>Email<input type="email" value={f.issuer.email ?? ''} onChange={e => issuer('email', e.target.value)}/></label>
      <label>Phone<input value={f.issuer.phone ?? ''} onChange={e => issuer('phone', e.target.value)}/></label></div>
    <ImageField label="Company logo" folder="invoice" value={f.issuer.logo_url ?? ''} onChange={v => issuer('logo_url', v)}/>
    <h3 className="sp">Payment information</h3>
    <div className="formrow">
      <label>Account name<input value={f.payment.account_name ?? ''} onChange={e => payment('account_name', e.target.value)}/></label>
      <label>Account number<input value={f.payment.account_number ?? ''} onChange={e => payment('account_number', e.target.value)}/></label>
      <label>Bank<input value={f.payment.bank ?? ''} onChange={e => payment('bank', e.target.value)}/></label>
      <label>Currency<input value={f.currency ?? 'NGN'} maxLength={3} onChange={e => setF({ ...f, currency: e.target.value })}/></label>
      <label>Pay within (business days)<input type="number" min="1" value={f.due_business_days ?? 7} onChange={e => setF({ ...f, due_business_days: e.target.value })}/></label></div>
    <label>Thank-you message<input value={f.thank_you ?? ''} onChange={e => setF({ ...f, thank_you: e.target.value })}/></label>
    <h3 className="sp">Default service lines</h3>
    <p className="muted">Used for the invoice created automatically when a journal is published and by "Create invoice". Prices are yours to set; none are pre-filled.</p>
    <ItemsEditor items={tpl} onChange={setTpl}/>
    <label className="ck"><input type="checkbox" checked={!!f.auto_issue} onChange={e => setF({ ...f, auto_issue: e.target.checked })}/> Issue an invoice automatically when a journal is published (needs at least one default line)</label>
    <p><button className="btn gold">Save invoice settings</button></p>{msg && <p role="status">{msg}</p>}</form>)
}

type Row = Invoice & { journals: { title: string } | null }
function Manage() {
  const [rows, setRows] = useState<Row[]>([]); const [journals, setJournals] = useState<{ id: string; title: string }[]>([]); const [err, setErr] = useState(''); const [msg, setMsg] = useState('')
  const [jid, setJid] = useState(''); const [billTo, setBillTo] = useState(''); const [cur, setCur] = useState(''); const [custom, setCustom] = useState<Item[]>([]); const [useCustom, setUseCustom] = useState(false); const [paidOn, setPaidOn] = useState(new Date().toISOString().slice(0, 10))
  const load = useCallback(() => { supabase.from('invoices').select('*, journals(title)').order('issued_on', { ascending: false }).order('invoice_no', { ascending: false }).then(({ data, error }) => { if (error) setErr(error.message); else setRows((data ?? []) as never) }) }, [])
  useEffect(() => { load(); supabase.from('journals').select('id,title').order('title').then(({ data }) => { const l = (data ?? []) as { id: string; title: string }[]; setJournals(l); setJid(l[0]?.id ?? '') }) }, [load])
  async function create(e: FormEvent) {
    e.preventDefault(); setErr(''); setMsg('')
    const { error } = await supabase.rpc('create_invoice', { p_journal: jid, p_items: useCustom ? toJson(custom) : null, p_bill_to: billTo || null, p_currency: cur || null })
    if (error) return setErr(error.message); setMsg('Invoice created.'); setBillTo(''); load()
  }
  async function update(r: Row, patch: Partial<Invoice>) { const { error } = await supabase.from('invoices').update(patch).eq('id', r.id); if (error) setErr(error.message); else load() }
  return (<>
    {err && <p role="alert">{err}</p>}{msg && <p role="status">{msg}</p>}
    <form onSubmit={create}><h3>Create invoice</h3>
      <div className="formrow">
        <label>Journal<select value={jid} onChange={e => setJid(e.target.value)} required>{journals.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
        <label>Currency (optional)<input value={cur} maxLength={3} onChange={e => setCur(e.target.value)} placeholder="default"/></label></div>
      <label>Bill to (optional, one line each)<textarea rows={3} value={billTo} onChange={e => setBillTo(e.target.value)} placeholder={'The Managing Editor,\nJournal name\nDepartment / institution'}/></label>
      <label className="ck"><input type="checkbox" checked={useCustom} onChange={e => { setUseCustom(e.target.checked); if (e.target.checked && !custom.length) setCustom([blankItem()]) }}/> Use custom lines instead of the default service lines</label>
      {useCustom && <ItemsEditor items={custom} onChange={setCustom}/>}
      <p><button className="btn gold sm" disabled={!jid}>Create invoice</button></p></form>
    <h3 className="sp">All invoices</h3>
    <label>Date to record when marking paid<input type="date" value={paidOn} onChange={e => setPaidOn(e.target.value)}/></label>
    <div className="tscroll"><table><thead><tr><th>Invoice</th><th>Date</th><th>Journal</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>
      {rows.length ? rows.map(r => (<tr key={r.id}><td>#{r.invoice_no}</td><td>{fmtDate(r.issued_on)}</td><td>{r.journals?.title ?? '—'}</td><td>{money(Number(r.total), r.currency)}</td>
        <td><span className="tag">{r.status}</span>{r.paid_on ? ` ${fmtDate(r.paid_on)}` : ''}</td>
        <td style={{ whiteSpace: 'nowrap' }}><Link className="chip" to={`/invoices/${r.id}`}>View</Link>
          {r.status !== 'paid' && <button type="button" className="chip" disabled={!paidOn} onClick={() => update(r, { status: 'paid', paid_on: paidOn })}>Mark paid</button>}
          {r.status !== 'unpaid' && <button type="button" className="chip" onClick={() => update(r, { status: 'unpaid', paid_on: null })}>Mark unpaid</button>}
          {r.status !== 'void' && <button type="button" className="chip" onClick={() => { if (window.confirm('Void this invoice?')) update(r, { status: 'void', paid_on: null }) }}>Void</button>}</td></tr>))
        : <tr><td colSpan={6} className="muted">No invoices yet.</td></tr>}</tbody></table></div></>)
}

export default function AdminInvoices() {
  const [tab, setTab] = useState<'manage' | 'settings'>('manage')
  return (<div className="panel"><h2>Invoices</h2>
    <p className="muted">Invoices from this platform to the publisher of a journal, in the same layout as a printed receipt. The invoice number is YY-MM-NNN and counts up each month.</p>
    <div className="tabs" role="group" aria-label="Invoice sections">
      <button type="button" className={tab === 'manage' ? 'on' : ''} onClick={() => setTab('manage')}>Invoices</button>
      <button type="button" className={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}>Company, payment and default lines</button></div>
    {tab === 'manage' ? <Manage/> : <Settings/>}</div>)
}
