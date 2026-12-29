import { useEffect, useRef, useState } from 'react'
import { Download, Loader2, Plus, RefreshCw, Sparkles, X } from 'lucide-react'
import { getStatus, tryOn } from '../lib/api.ts'
import { readPhoto, toJpeg } from '../lib/images.ts'
import type { Outfit } from '../lib/types.ts'
import { newId, useWardrobe } from '../state.tsx'
import { Collage, Dialog, sortPieces } from './ui.tsx'

const LAST = 'wardrobe-ai:body'

export function TryOnDialog({ outfit, onClose }: { outfit: Outfit; onClose: () => void }) {
  const { bodies, tryons, byId, commit, toast } = useWardrobe()
  const [bodyId, setBodyId] = useState(() => localStorage.getItem(LAST) ?? '')
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(true)
  const [before, setBefore] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { getStatus().then((s) => setConnected(s.tryOn)).catch((e: Error) => setError(e.message)) }, [])

  const body = bodies.find((b) => b.id === bodyId) ?? bodies[0]
  const pieces = sortPieces(outfit.itemIds.flatMap((id) => byId.get(id) ?? []))
  const result = body && tryons.find((t) => t.id === `${body.id}:${outfit.key}`)
  const choose = (id: string) => { setBodyId(id); localStorage.setItem(LAST, id); setBefore(false); setError('') }

  const addBody = async (file?: File) => {
    if (!file) return
    try {
      const { image } = await readPhoto(file, 1536)
      const id = newId()
      if (await commit([{ store: 'bodies', put: { id, image, createdAt: Date.now() } }])) choose(id)
    } catch (e) { setError((e as Error).message) }
  }
  const removeBody = (id: string) => {
    void commit([{ store: 'bodies', del: id }, ...tryons.filter((t) => t.id.startsWith(`${id}:`)).map((t) => ({ store: 'tryons' as const, del: t.id }))])
  }
  const generate = async () => {
    setBusy(true); setError(''); setBefore(false)
    try {
      const garments = await Promise.all(pieces.map(async (p) => ({ image: await toJpeg(p.image), label: `${p.name} (${p.color}, ${p.category})` })))
      const { image } = await tryOn({ person: body.image, garments, confirmedAdult: true })
      if (await commit([{ store: 'tryons', put: { id: `${body.id}:${outfit.key}`, image, createdAt: Date.now() } }])) toast('Your try-on is ready')
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <Dialog title="Try it on" onClose={onClose} wide>
      <input ref={input} type="file" accept="image/*" hidden aria-label="Full-body photo" onChange={(e) => { void addBody(e.target.files?.[0]); e.target.value = '' }} />
      <div className="tryon">
        <div className={`stage ${busy ? 'busy' : ''}`}>
          {body ? <img src={result && !before ? result.image : body.image} alt={result && !before ? 'You wearing this outfit' : 'Your full-body photo'} /> : <p>Add a full-body photo to see this outfit on you.</p>}
          {busy && <div className="stage-note" role="status"><Loader2 className="spin" size={20} /> Dressing you. This can take a minute.</div>}
          {result && !busy && <button className="btn ghost compare" aria-pressed={before} onClick={() => setBefore((b) => !b)}>{before ? 'Show outfit' : 'Show original'}</button>}
        </div>
        <div className="tryon-side">
          <Collage items={pieces} />
          <h3>Your photos</h3>
          {bodies.length > 0 && (
            <div className="bodies">
              {bodies.map((b, i) => (
                <div key={b.id}>
                  <button className="body" disabled={busy} aria-pressed={b.id === body?.id} aria-label={`Use photo ${i + 1}`} onClick={() => choose(b.id)}><img src={b.image} alt="" /></button>
                  <button className="icon solid mini" disabled={busy} aria-label={`Delete photo ${i + 1}`} onClick={() => removeBody(b.id)}><X size={13} /></button>
                </div>
              ))}
            </div>
          )}
          <label className="check"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> The person in the photo I’m adding is me, or agreed to this, and is 18 or older.</label>
          <button className="btn ghost" disabled={!agreed || busy} onClick={() => input.current!.click()}><Plus size={17} /> Add full-body photo</button>
          {!connected && <p className="notice">Try-on needs a Gemini API key. Add <code>GEMINI_API_KEY</code> to <code>.env</code> and restart the app.</p>}
          {error && <p className="notice bad" role="alert">{error}</p>}
          <button className="btn" disabled={!body || busy || !connected} onClick={generate}>{result ? <><RefreshCw size={17} /> Make another version</> : <><Sparkles size={17} /> Generate try-on</>}</button>
          {result && <a className="btn ghost" href={result.image} download="wardrobe-try-on.png"><Download size={17} /> Download</a>}
          <p className="hint">Photos are saved in this project’s photos folder. Generating sends your photo and these pieces to Google Gemini. The result is an AI preview, so fit may differ.</p>
        </div>
      </div>
    </Dialog>
  )
}
