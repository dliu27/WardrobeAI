import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { CATEGORIES, COLORS, COLOR_HEX, VIBES, WARMTHS, type Color, type Item, type Tags } from '../lib/types.ts'

export const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])
  return (
    <dialog ref={ref} className={wide ? 'wide' : ''} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet">
        <div className="sheet-head"><h2>{title}</h2><button className="icon" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
        {children}
      </div>
    </dialog>
  )
}

export const Dot = ({ color }: { color: Color }) => <i className="dot" style={{ background: COLOR_HEX[color] }} aria-hidden />

export const Picture = ({ item }: { item: Item }) => <img src={item.image} alt={item.name} className={item.sample ? 'art' : ''} loading="lazy" draggable={false} />

const ORDER = ['outerwear', 'tops', 'dresses', 'bottoms', 'shoes', 'accessories']
export const sortPieces = (items: Item[]) => [...items].sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category))

/** Flat-lay collage: main pieces large, shoes and accessories in a side column. */
export function Collage({ items, action }: { items: Item[]; action?: (item: Item) => ReactNode }) {
  const pieces = sortPieces(items)
  const main = pieces.filter((i) => !['shoes', 'accessories'].includes(i.category))
  const side = pieces.filter((i) => ['shoes', 'accessories'].includes(i.category))
  const tile = (i: Item) => <div className={`piece ${i.category}`} key={i.id}><Picture item={i} />{action?.(i)}</div>
  return (
    <div className={`collage n${main.length}`}>
      <div className="collage-main">{main.map(tile)}</div>
      {side.length > 0 && <div className="collage-side">{side.map(tile)}</div>}
    </div>
  )
}

const ONE: Record<Tags['category'], string> = { tops: 'top', bottoms: 'bottoms', dresses: 'dress', outerwear: 'jacket', shoes: 'shoes', accessories: 'accessory' }
export const defaultName = (t: Tags) => `${cap(t.color)} ${ONE[t.category]}`

export function TagFields({ value, onChange }: { value: Tags; onChange: (t: Tags) => void }) {
  const select = <K extends 'category' | 'color' | 'vibe' | 'warmth'>(k: K, options: readonly Tags[K][]) => (
    <label>{cap(k)}
      <select value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })}>
        {options.map((o) => <option key={o} value={o}>{cap(o)}</option>)}
      </select>
    </label>
  )
  return (
    <div className="tag-fields">
      <label className="full">Name<input value={value.name} maxLength={60} placeholder={defaultName(value)} onChange={(e) => onChange({ ...value, name: e.target.value })} /></label>
      {select('category', CATEGORIES)}{select('color', COLORS)}{select('vibe', VIBES)}{select('warmth', WARMTHS)}
    </div>
  )
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <div className="empty"><svg viewBox="0 0 120 70" width="120" aria-hidden><path d="M0 6H120M60 6V16M54 24a6 6 0 1 1 6 6v7L18 62h84L60 37" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg><h2>{title}</h2><p>{children}</p>{action && <div className="row center">{action}</div>}</div>
}
