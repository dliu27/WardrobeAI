import { useEffect, useMemo, useRef, useState } from 'react'
import { MessageCircle, Pencil, Plus, Search, Sparkles, Trash2, X } from 'lucide-react'
import { sampleCloset } from '../lib/samples.ts'
import { CATEGORIES, COLORS, VIBES, WARMTHS, type Item, type Tags } from '../lib/types.ts'
import { useWardrobe } from '../state.tsx'
import { cap, Dialog, Dot, Empty, Picture, TagFields } from '../components/ui.tsx'
import { Upload } from '../components/Upload.tsx'
import { GeminiDialog } from '../components/Gemini.tsx'

type Filters = { [K in 'category' | 'color' | 'vibe' | 'warmth']: string | null }
const NONE: Filters = { category: null, color: null, vibe: null, warmth: null }

export function Closet({ onStyle }: { onStyle: (id: string) => void }) {
  const { items, commit, removeItem, toast } = useWardrobe()
  const [filters, setFilters] = useState<Filters>(NONE)
  const [query, setQuery] = useState('')
  const [files, setFiles] = useState<File[] | null>(null)
  const [editing, setEditing] = useState<Item | null>(null)
  const [gemini, setGemini] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const accept = (list: FileList | null) => {
    const images = [...(list ?? [])].filter((f) => f.type.startsWith('image/'))
    if (images.length) setFiles(images)
    else if (list?.length) toast('Those files are not images.')
  }
  const acceptRef = useRef(accept)
  acceptRef.current = accept
  useEffect(() => {
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files')
    const over = (e: DragEvent) => { if (hasFiles(e)) { e.preventDefault(); setDragging(true) } }
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDragging(false) }
    const drop = (e: DragEvent) => { if (hasFiles(e)) { e.preventDefault(); setDragging(false); acceptRef.current(e.dataTransfer!.files) } }
    addEventListener('dragover', over); addEventListener('dragleave', leave); addEventListener('drop', drop)
    return () => { removeEventListener('dragover', over); removeEventListener('dragleave', leave); removeEventListener('drop', drop) }
  }, [])

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return items.filter((i) => {
      const text = `${i.name} ${i.category} ${i.color} ${i.vibe} ${i.warmth}`.toLowerCase()
      return (Object.keys(filters) as (keyof Filters)[]).every((k) => !filters[k] || i[k] === filters[k]) && words.every((w) => text.includes(w))
    })
  }, [items, filters, query])
  const filtering = query !== '' || Object.values(filters).some(Boolean)
  const clear = () => { setFilters(NONE); setQuery('') }
  const samples = items.filter((i) => i.sample)

  const chips = (k: keyof Filters, options: readonly string[]) => {
    const present = options.filter((o) => items.some((i) => i[k] === o))
    if (!present.length) return null
    return (
      <div className="chips" role="group" aria-label={`Filter by ${k}`}>
        <span>{cap(k)}</span>
        {present.map((o) => (
          <button key={o} className="chip" aria-pressed={filters[k] === o} onClick={() => setFilters((f) => ({ ...f, [k]: f[k] === o ? null : o }))}>
            {k === 'color' && <Dot color={o as Item['color']} />}{cap(o)}
          </button>
        ))}
      </div>
    )
  }

  const uploadBtn = <button className="btn" onClick={() => input.current!.click()}><Plus size={18} /> Add photos</button>
  return (
    <>
      <input ref={input} type="file" accept="image/*" multiple hidden aria-label="Clothing photos" onChange={(e) => { accept(e.target.files); e.target.value = '' }} />
      <div className="head">
        <div><h1>Your closet</h1>{items.length > 0 && <p>{items.length} piece{items.length === 1 ? '' : 's'}</p>}</div>
        {items.length > 0 && <div className="row"><button className="btn ghost" onClick={() => setGemini(true)}><MessageCircle size={18} /> Use in Gemini</button>{uploadBtn}</div>}
      </div>

      {items.length === 0 ? (
        <Empty title="Nothing hanging here yet" action={<>{uploadBtn}<button className="btn ghost" onClick={() => void commit(sampleCloset().reverse().map((put) => ({ store: 'items', put })))}>Try a sample closet</button></>}>
          Add photos of your clothes. Use one photo per piece, then tag each with a category, color, vibe and warmth.
        </Empty>
      ) : (
        <>
          <div className="filters">
            <label className="search"><Search size={18} aria-hidden /><input type="search" aria-label="Search closet" placeholder="Search, e.g. blue casual" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            {chips('category', CATEGORIES)}{chips('color', COLORS)}{chips('vibe', VIBES)}{chips('warmth', WARMTHS)}
          </div>
          <div className="row between result-line">
            <span aria-live="polite">{filtering ? `${shown.length} of ${items.length} pieces` : ''}</span>
            {filtering ? <button className="link" onClick={clear}><X size={15} /> Clear filters</button>
              : samples.length > 0 && <button className="link" onClick={() => samples.length === 1 ? removeItem(samples[0]) : setEditing({ ...samples[0], id: '__clear' })}>Remove sample pieces</button>}
          </div>
          {shown.length === 0 ? <Empty title="No matches" action={<button className="btn ghost" onClick={clear}>Clear filters</button>}>Nothing in your closet fits all of these filters.</Empty> : (
            <div className="grid">
              {shown.map((i, n) => (
                <article className="card" key={i.id} style={{ animationDelay: `${Math.min(n, 12) * 25}ms` }}>
                  <div className="photo">
                    <Picture item={i} />
                    <div className="card-actions">
                      <button className="icon solid" aria-label={`Edit ${i.name}`} onClick={() => setEditing(i)}><Pencil size={16} /></button>
                      <button className="icon solid" aria-label={`Remove ${i.name}`} onClick={() => removeItem(i)}><Trash2 size={16} /></button>
                    </div>
                    <button className="style-it" onClick={() => onStyle(i.id)}><Sparkles size={15} /> Style this</button>
                  </div>
                  <h3>{i.name}</h3>
                  <p className="tags"><Dot color={i.color} />{cap(i.color)} · {cap(i.vibe)} · {cap(i.warmth)}</p>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {dragging && <div className="dropzone">Drop photos to add them</div>}
      {gemini && <GeminiDialog onClose={() => setGemini(false)} />}
      {files && <Upload files={files} onClose={() => setFiles(null)} />}
      {editing?.id === '__clear' ? <ClearSamples samples={samples} onClose={() => setEditing(null)} />
        : editing && <EditItem item={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function EditItem({ item, onClose }: { item: Item; onClose: () => void }) {
  const { commit } = useWardrobe()
  const [tags, setTags] = useState<Tags>({ name: item.name, category: item.category, color: item.color, vibe: item.vibe, warmth: item.warmth })
  return (
    <Dialog title="Edit piece" onClose={onClose}>
      <div className="draft"><img src={item.image} alt="" /><TagFields value={tags} onChange={setTags} /></div>
      <div className="sheet-foot"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={!tags.name.trim()} onClick={async () => { if (await commit([{ store: 'items', put: { ...item, ...tags, name: tags.name.trim() } }])) onClose() }}>Save changes</button></div>
    </Dialog>
  )
}

function ClearSamples({ samples, onClose }: { samples: Item[]; onClose: () => void }) {
  const { saved, trips, commit } = useWardrobe()
  const ids = new Set(samples.map((s) => s.id))
  const outfits = saved.filter((o) => o.itemIds.some((id) => ids.has(id)))
  const clear = async () => {
    const keep = (l: string[]) => l.filter((id) => !ids.has(id))
    const ok = await commit([
      ...samples.map((s) => ({ store: 'items' as const, del: s.id })),
      ...outfits.map((o) => ({ store: 'saved' as const, del: o.id })),
      ...trips.map((t) => ({ store: 'trips' as const, put: { ...t, itemIds: keep(t.itemIds), packedIds: keep(t.packedIds) } })),
    ])
    if (ok) onClose()
  }
  return (
    <Dialog title="Remove sample pieces?" onClose={onClose}>
      <p>This removes {samples.length} sample pieces{outfits.length > 0 && ` and ${outfits.length} saved outfit${outfits.length > 1 ? 's' : ''} that use them`}. Your own photos stay.</p>
      <div className="sheet-foot"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" onClick={clear}>Remove samples</button></div>
    </Dialog>
  )
}
