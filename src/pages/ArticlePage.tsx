import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Layout from '../components/Layout'
import { Prose } from '../components/PortalBits'
import { doiUrl, fmtDate, pdfUrl, track } from '../lib/portal'
import { supabase } from '../lib/supabase'

type A = {
  id: string; title_en: string; title_fr: string | null; abstract_en: string | null; abstract_fr: string | null; keywords: string[]
  authors_text: string; category: string | null; doi: string | null; pdf_path: string | null; published_at: string
  access_type: string; view_count: number; download_count: number; citation_count: number; references_text: string | null
  supplementary_url: string | null; first_page: number | null; last_page: number | null
  journals: { slug: string; title: string; abbreviation: string | null } | null
  issues: { volume: number; number: number; year: number } | null
  journal_sections: { name: string } | null
}

function cite(a: A, kind: 'bibtex' | 'ris') {
  const year = a.issues?.year ?? new Date(a.published_at).getFullYear()
  const authors = a.authors_text.split(/;\s*/).filter(Boolean)
  const jt = a.journals?.title ?? ''
  if (kind === 'bibtex') {
    const key = `${(authors[0] ?? 'article').split(/\s+/).pop()?.replace(/\W/g, '') || 'article'}${year}`
    return `@article{${key},\n  title = {${a.title_en}},\n  author = {${authors.join(' and ')}},\n  journal = {${jt}},\n  year = {${year}},${a.issues ? `\n  volume = {${a.issues.volume}},\n  number = {${a.issues.number}},` : ''}${a.first_page ? `\n  pages = {${a.first_page}${a.last_page ? `--${a.last_page}` : ''}},` : ''}${a.doi ? `\n  doi = {${a.doi}},` : ''}\n}\n`
  }
  return ['TY  - JOUR', `TI  - ${a.title_en}`, ...authors.map(x => `AU  - ${x}`), `JO  - ${jt}`, `PY  - ${year}`,
    ...(a.issues ? [`VL  - ${a.issues.volume}`, `IS  - ${a.issues.number}`] : []), ...(a.first_page ? [`SP  - ${a.first_page}`] : []),
    ...(a.last_page ? [`EP  - ${a.last_page}`] : []), ...(a.doi ? [`DO  - ${a.doi}`] : []), ...a.keywords.map(k => `KW  - ${k}`), 'ER  - ', ''].join('\n')
}

export default function ArticlePage() {
  const { id } = useParams<{ id: string }>()
  const [a, setA] = useState<A | null | undefined>(undefined); const [lang, setLang] = useState<'en' | 'fr'>('en'); const [msg, setMsg] = useState('')
  useEffect(() => {
    setA(undefined)
    supabase.from('articles').select('*, journals(slug,title,abbreviation), issues(volume,number,year), journal_sections(name)').eq('id', id).maybeSingle()
      .then(({ data }) => { setA((data as unknown as A) ?? null); if (data) track(id, 'view') })
  }, [id])

  function save(kind: 'bibtex' | 'ris') {
    if (!a) return
    const blob = new Blob([cite(a, kind)], { type: 'text/plain' }); const url = URL.createObjectURL(blob)
    const l = document.createElement('a'); l.href = url; l.download = `article.${kind === 'bibtex' ? 'bib' : 'ris'}`; l.click(); URL.revokeObjectURL(url)
  }
  async function copy() {
    if (!a) return
    try { await navigator.clipboard.writeText(cite(a, 'bibtex')); setMsg('BibTeX copied.') } catch { setMsg('Copy is not available in this browser; use the download buttons.') }
  }

  return (<Layout><section className="wrap page narrow-wide">
    {a === undefined ? <p role="status">Loading…</p> : a === null ? <><h1>Article not found</h1><Link to="/search" className="btn gold">Search articles</Link></> : (<article>
      <p className="muted">
        {a.journals && <Link className="lnk" to={`/journals/${a.journals.slug}`}>{a.journals.title}</Link>}
        {a.issues && <> · Vol. {a.issues.volume}, No. {a.issues.number} ({a.issues.year})</>}
        {a.journal_sections && <> · {a.journal_sections.name}</>}</p>
      <p>{a.category && <span className="tag">{a.category}</span>} <span className="tag">{a.access_type === 'open' ? 'Open access' : 'Restricted'}</span></p>
      <h1>{lang === 'fr' && a.title_fr ? a.title_fr : a.title_en}</h1>
      <p className="pt-authors">{a.authors_text}</p>
      <p className="pt-foot"><span>Published {fmtDate(a.published_at)}</span>
        {a.doi && <a className="lnk" href={doiUrl(a.doi)} target="_blank" rel="noreferrer">DOI: {a.doi}</a>}
        <span>{a.view_count} views · {a.download_count} downloads{a.citation_count > 0 ? ` · ${a.citation_count} citations` : ''}</span></p>
      <div className="pt-actions">
        {a.pdf_path ? <a className="btn gold" href={pdfUrl(a.pdf_path)} target="_blank" rel="noreferrer" onClick={() => track(a.id, 'download')}>Download PDF (full text)</a>
          : <span className="muted">Full text PDF is not available yet.</span>}
        {a.supplementary_url && <a className="btn ghost" href={a.supplementary_url} target="_blank" rel="noreferrer">Supplementary material</a>}
      </div>
      {a.title_fr && a.abstract_fr && <div className="tabs" role="group" aria-label="Language">
        <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>English</button>
        <button type="button" className={lang === 'fr' ? 'on' : ''} onClick={() => setLang('fr')} lang="fr">Français</button></div>}
      <h2>{lang === 'fr' ? 'Résumé' : 'Abstract'}</h2>
      <div lang={lang}><Prose text={lang === 'fr' && a.abstract_fr ? a.abstract_fr : a.abstract_en} empty="No abstract available."/></div>
      {a.keywords.length > 0 && <p><b>Keywords: </b>{a.keywords.map(k => <Link key={k} to={`/search?keyword=${encodeURIComponent(k)}`} className="chip">{k}</Link>)}</p>}
      {a.references_text && <><h2>References</h2><Prose text={a.references_text}/></>}
      <h2>Cite this article</h2>
      <div className="pt-actions"><button type="button" className="btn ghost sm" onClick={() => save('bibtex')}>Export BibTeX</button>
        <button type="button" className="btn ghost sm" onClick={() => save('ris')}>Export RIS</button>
        <button type="button" className="btn ghost sm" onClick={copy}>Copy BibTeX</button></div>
      {msg && <p role="status" className="muted">{msg}</p>}
    </article>)}
  </section></Layout>)
}
