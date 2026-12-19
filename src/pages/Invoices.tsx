import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Empty } from '../components/PortalBits'
import { amountInWords, fmtDate, Invoice, InvoiceItem } from '../lib/portal'
import { supabase } from '../lib/supabase'

export const money = (n: number, cur: string) => {
  try { return new Intl.NumberFormat('en-NG', { style: 'currency', currency: cur, minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n).replace(/^(\D+)(?=\d)/, '$1 ') }
  catch { return `${cur} ${n}` }
}
const money2 = (n: number, cur: string) => {
  try { return new Intl.NumberFormat('en-NG', { style: 'currency', currency: cur, minimumFractionDigits: 2 }).format(n).replace(/^(\D+)(?=\d)/, '$1 ') } catch { return `${cur} ${n}` }
}

export function InvoiceList() {
  const [rows, setRows] = useState<(Invoice & { journals: { title: string } | null })[]>([]); const [state, setState] = useState<'loading' | 'ok' | 'err'>('loading')
  useEffect(() => {
    supabase.from('invoices').select('*, journals(title)').order('issued_on', { ascending: false }).order('invoice_no', { ascending: false })
      .then(({ data, error }) => { if (error) setState('err'); else { setRows((data ?? []) as never); setState('ok') } })
  }, [])
  return (<section><h1>Invoices</h1>
    <p className="muted">Invoices issued for journals published on the platform. Open one to view it, print it or save it as a PDF.</p>
    {state === 'loading' ? <p role="status">Loading…</p> : state === 'err' ? <p role="alert">Invoices could not be loaded.</p>
      : rows.length === 0 ? <Empty>No invoices yet.</Empty> : (
      <div className="tscroll"><table><thead><tr><th>Invoice</th><th>Date</th><th>Journal</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>
        {rows.map(r => (<tr key={r.id}><td>#{r.invoice_no}</td><td>{fmtDate(r.issued_on)}</td><td>{r.journals?.title ?? '—'}</td><td>{money2(Number(r.total), r.currency)}</td>
          <td><span className="tag">{r.status}</span></td><td><Link className="chip" to={`/invoices/${r.id}`}>View<span className="sr"> invoice {r.invoice_no}</span></Link></td></tr>))}</tbody></table></div>)}
  </section>)
}

export function InvoiceView() {
  const { id } = useParams<{ id: string }>()
  const [inv, setInv] = useState<Invoice | null | undefined>(undefined); const [items, setItems] = useState<InvoiceItem[]>([])
  useEffect(() => {
    supabase.from('invoices').select('*').eq('id', id).maybeSingle().then(({ data }) => setInv((data as Invoice) ?? null))
    supabase.from('invoice_items').select('*').eq('invoice_id', id).order('position').then(({ data }) => setItems((data as InvoiceItem[]) ?? []))
  }, [id])
  if (inv === undefined) return <p role="status">Loading…</p>
  if (inv === null) return <><h1>Invoice not found</h1><Link to="/invoices" className="btn gold">All invoices</Link></>
  const co = inv.issuer ?? {}; const pay = inv.payment ?? {}
  const contacts = [co.website, co.email, co.phone].filter(Boolean)
  const hasPay = pay.account_name || pay.account_number || pay.bank

  return (<>
    <div className="inv-actions no-print">
      <Link to="/invoices" className="btn ghost sm">← All invoices</Link>
      <button type="button" className="btn gold sm" onClick={() => window.print()}>Print / Save as PDF</button>
    </div>
    <article className="inv-paper" aria-label={`Invoice ${inv.invoice_no}`}>
      <header className="inv-head">
        <div className="inv-brand">{co.logo_url && <img src={co.logo_url} alt=""/>}<b>{co.company_name}</b></div>
        {contacts.length > 0 && <ul className="inv-contacts">{contacts.map(c => <li key={c}>{c}</li>)}</ul>}
      </header>

      <div className="inv-titlerow">
        <h1 className="inv-no">INVOICE# {inv.invoice_no}</h1>
        <p className="inv-date">Date: {fmtDate(inv.issued_on)}</p>
      </div>
      <p className="inv-billto">{inv.bill_to_lines.split('\n').map((l, i) => <span key={i}>{l}<br/></span>)}</p>

      <table className="inv-table">
        <thead><tr><th>DESCRIPTION</th><th>QTY</th><th>PRICE</th><th>TOTAL</th></tr></thead>
        <tbody>{items.map(it => (
          <tr key={it.id}>
            <td><span className="inv-item-title">{it.position}. <b>{it.title}</b></span>
              {it.details && <ul>{it.details.split('\n').filter(Boolean).map((d, i) => <li key={i}>{d}</li>)}</ul>}</td>
            <td className="inv-qty">{it.qty_label}</td>
            <td className="inv-num">{it.price_note ?? (it.price != null ? money(Number(it.price), inv.currency) : '')}</td>
            <td className="inv-num">{it.total_note ?? money(Number(it.line_total), inv.currency)}</td></tr>))}</tbody>
      </table>

      <div className="inv-foot">
        <div className="inv-pay">
          {(hasPay || inv.due_business_days) && <>
            <h2>PAYMENT INFORMATION</h2>
            {hasPay && <><p className="inv-small">Pay to the bank account below{inv.due_business_days ? <> <b>within {inv.due_business_days} business days</b> of the invoice date</> : null}:</p>
              <p className="inv-bank">{pay.account_name && <>Account Name: {pay.account_name}<br/></>}{pay.account_number && <>Account Number: {pay.account_number}<br/></>}{pay.bank && <>Bank: {pay.bank}</>}</p></>}</>}
          <p className="inv-status">Payment Status: <b className={`st-${inv.status}`}>{inv.status.toUpperCase()}</b>{inv.status === 'paid' && inv.paid_on ? <> ({fmtDate(inv.paid_on)})</> : null}</p>
        </div>
        <div className="inv-sum">
          <p className="inv-total"><span>TOTAL</span> {money2(Number(inv.total), inv.currency)}</p>
          <p className="inv-words">Amount in words: <u>{amountInWords(Number(inv.total), inv.currency)}</u></p>
          {inv.thank_you && <p className="inv-thanks">{inv.thank_you}</p>}
        </div>
      </div>
    </article>
  </>)
}
