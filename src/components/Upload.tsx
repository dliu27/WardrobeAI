import { useEffect, useRef, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { guessColor, readPhoto } from '../lib/images.ts'
import type { Tags } from '../lib/types.ts'
import { newId, useWardrobe } from '../state.tsx'
import { defaultName, Dialog, TagFields } from './ui.tsx'

interface Draft { id: string; image: string; tags: Tags }

export function Upload({ files, onClose }: { files: File[]; onClose: () => void }) {
  const { commit, toast } = useWardrobe()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [done, setDone] = useState(0)
  const [notes, setNotes] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const note = (t: string) => setNotes((n) => (n.includes(t) ? n : [...n, t]))
    void (async () => {
      for (const file of files) {
        try {
          const image = await readPhoto(file)
          const color = await guessColor(image)
          setDrafts((d) => [...d, { id: newId(), image, tags: { name: '', category: 'tops', color, vibe: 'casual', warmth: 'medium' } }])
        } catch (err) {
          note(`${file.name}: ${(err as Error).message}`)
        }
        setDone((n) => n + 1)
      }
    })()
  }, [files])

  const busy = done < files.length
  const save = async () => {
    setSaving(true)
    const now = Date.now()
    const ok = await commit(drafts.map((d, i) => ({ store: 'items' as const, put: { id: d.id, image: d.image, ...d.tags, name: d.tags.name.trim() || defaultName(d.tags), createdAt: now + i } })))
    setSaving(false)
    if (!ok) return
    toast(`Added ${drafts.length} item${drafts.length > 1 ? 's' : ''} to your closet`)
    onClose()
  }

  return (
    <Dialog title={busy ? 'Reading your photos' : 'Tag your pieces'} onClose={onClose} wide>
      {busy && <div className="progress" role="status"><Loader2 className="spin" size={18} /> Opening photo {done + 1} of {files.length}<div><i style={{ width: `${(done / files.length) * 100}%` }} /></div></div>}
      {notes.map((n) => <p className="notice" key={n}>{n}</p>)}
      {!busy && drafts.length > 0 && <p className="hint lead">Color is guessed from the photo. Leave the name blank to use the suggested one.</p>}
      <div className="drafts">
        {drafts.map((d) => (
          <div className="draft" key={d.id}>
            <img src={d.image} alt={d.tags.name || 'New item'} />
            <TagFields value={d.tags} onChange={(tags) => setDrafts((all) => all.map((x) => (x.id === d.id ? { ...x, tags } : x)))} />
            <button className="icon" aria-label={`Discard ${d.tags.name || 'item'}`} onClick={() => setDrafts((all) => all.filter((x) => x.id !== d.id))}><Trash2 size={18} /></button>
          </div>
        ))}
      </div>
      <div className="sheet-foot">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn" disabled={busy || saving || !drafts.length} onClick={save}>Add {drafts.length || ''} to closet</button>
      </div>
    </Dialog>
  )
}
