import { useRef, useState } from 'react'
import { IMAGE_TYPES, uploadImage } from '../lib/portal'

/* Upload an image to the "media" bucket (staff only) and return its public URL; a pasted URL still works. */
export default function ImageField({ label, value, onChange, folder }: { label: string; value: string; onChange: (url: string) => void; folder: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  async function pick(file?: File) {
    if (!file) return
    setBusy(true); setErr('')
    try { onChange(await uploadImage(file, folder)) } catch (e) { setErr(e instanceof Error ? e.message : 'Upload failed') }
    setBusy(false); if (input.current) input.current.value = ''
  }
  return (
    <div className="imgfield">
      <span className="imgfield-label">{label}</span>
      <div className="imgfield-row">
        {value ? <img src={value} alt="" className="imgfield-prev"/> : <span className="imgfield-prev imgfield-empty" aria-hidden="true">No image</span>}
        <div className="imgfield-ctl">
          <input ref={input} type="file" accept={IMAGE_TYPES.join(',')} className="sr" id={`up-${folder}-${label}`} onChange={e => pick(e.target.files?.[0])}/>
          <label htmlFor={`up-${folder}-${label}`} className={`btn ghost sm ${busy ? 'disabled' : ''}`}>{busy ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}</label>
          {value && <button type="button" className="chip" onClick={() => onChange('')}>Remove</button>}
          <small className="muted">PNG, JPEG, WebP or GIF, up to 3 MB</small>
        </div>
      </div>
      <input type="url" value={value} onChange={e => onChange(e.target.value)} placeholder="…or paste an image address" aria-label={`${label} address`}/>
      {err && <p role="alert" className="imgfield-err">{err}</p>}
    </div>
  )
}
