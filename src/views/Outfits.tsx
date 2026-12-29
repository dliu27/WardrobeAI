import { useCallback, useEffect, useRef, useState } from 'react'
import { Bookmark, Briefcase, Coffee, Heart, Lock, LockOpen, Shuffle, Snowflake, UserRound, X } from 'lucide-react'
import { generateOutfits, missingFor } from '../lib/outfits.ts'
import { CATEGORIES, OCCASIONS, type Occasion, type Outfit } from '../lib/types.ts'
import { newId, useWardrobe } from '../state.tsx'
import { cap, Collage, Dialog, Empty, Picture, sortPieces } from '../components/ui.tsx'
import { TryOnDialog } from '../components/TryOn.tsx'
import type { Tab } from '../App.tsx'

const ICONS = { Work: Briefcase, Hangout: Coffee, Date: Heart, 'Cold Weather': Snowflake }

export function Outfits({ anchorId, setAnchorId, go }: { anchorId: string | null; setAnchorId: (id: string | null) => void; go: (t: Tab) => void }) {
  const { items, byId, saved, commit, toast, tryOnEnabled } = useWardrobe()
  const [occasion, setOccasion] = useState<Occasion>('Work')
  const [outfits, setOutfits] = useState<Outfit[]>([])
  const [round, setRound] = useState(0)
  const [picking, setPicking] = useState(false)
  const [trying, setTrying] = useState<Outfit | null>(null)
  const seen = useRef(new Set<string>())
  const anchor = anchorId ? byId.get(anchorId) : undefined

  const deal = useCallback((fresh: boolean) => {
    if (fresh) seen.current.clear()
    const r = generateOutfits(items, occasion, { anchor, seen: seen.current })
    if (r.wrapped && !fresh) {
      seen.current.clear()
      toast(r.total <= 3 ? `These are all the ${occasion.toLowerCase()} outfits this closet can make` : 'You have seen every combination, starting over')
    }
    r.outfits.forEach((o) => seen.current.add(o.key))
    setOutfits(r.outfits)
    setRound((n) => n + 1)
  }, [items, occasion, anchor, toast])
  // Re-deal only when the inputs change, not on every render.
  useEffect(() => { deal(true) }, [items, occasion, anchor]) // eslint-disable-line

  const missing = missingFor(items, occasion, anchor)
  const toggleSave = (o: Outfit) => {
    const existing = saved.find((s) => s.key === o.key)
    if (existing) void commit([{ store: 'saved', del: existing.id }])
    else void commit([{ store: 'saved', put: { ...o, id: newId(), name: `${o.occasion} look ${saved.filter((s) => s.occasion === o.occasion).length + 1}`, createdAt: Date.now() } }]).then((ok) => ok && toast('Saved to your outfits'))
  }

  if (!items.length) return <><div className="head"><h1>Outfits</h1></div><Empty title="Your closet is empty" action={<button className="btn" onClick={() => go('closet')}>Go to closet</button>}>Add a few pieces first. Outfits only use clothes you own.</Empty></>

  return (
    <>
      <div className="head">
        <h1>What’s the occasion?</h1>
        <button className="btn" onClick={() => deal(false)} disabled={!outfits.length}><Shuffle size={18} key={round} className="flip" /> Shuffle</button>
      </div>
      <div className="controls">
        <div className="segments" role="group" aria-label="Occasion">
          {OCCASIONS.map((o) => { const Icon = ICONS[o]; return <button key={o} aria-pressed={o === occasion} onClick={() => setOccasion(o)}><Icon size={17} aria-hidden /> {o}</button> })}
        </div>
        {anchor ? (
          <div className="anchor on">
            <button onClick={() => setPicking(true)} aria-label={`Change locked piece, ${anchor.name}`}><Picture item={anchor} /><span><small><Lock size={12} /> Locked in</small>{anchor.name}</span></button>
            <button className="icon" onClick={() => setAnchorId(null)} aria-label="Unlock piece"><X size={18} /></button>
          </div>
        ) : <button className="anchor" onClick={() => setPicking(true)}><LockOpen size={18} /> Lock a piece to build around</button>}
      </div>

      {outfits.length === 0 ? (
        <Empty title={`Can’t build a ${occasion.toLowerCase()} outfit yet`} action={<><button className="btn" onClick={() => go('closet')}>Add clothes</button><button className="btn ghost" onClick={() => go('gaps')}>See weak spots</button></>}>
          {missing.length ? `Your closet still needs ${missing.join(' and ')}.` : 'Add another piece to complete a look.'}
        </Empty>
      ) : (
        <div className="outfits" key={round}>
          {outfits.map((o, n) => {
            const pieces = sortPieces(o.itemIds.flatMap((id) => byId.get(id) ?? []))
            const isSaved = saved.some((s) => s.key === o.key)
            return (
              <article className="outfit" key={o.key} style={{ animationDelay: `${n * 80}ms` }}>
                <Collage items={pieces} action={(i) => {
                  const on = i.id === anchor?.id
                  return <button className={`pin ${on ? 'on' : ''}`} aria-pressed={on} aria-label={on ? `Unlock ${i.name}` : `Lock ${i.name}`} title={on ? 'Unlock' : 'Lock and rebuild around this'} onClick={() => setAnchorId(on ? null : i.id)}>{on ? <Lock size={15} /> : <LockOpen size={15} />}</button>
                }} />
                <p className="pieces">{pieces.map((i) => i.name).join(', ')}</p>
                <div className="row">
                  {tryOnEnabled && <button className="btn grow" onClick={() => setTrying(o)}><UserRound size={17} /> Try on</button>}
                  <button className={`btn ghost ${tryOnEnabled ? '' : 'grow'}`} aria-pressed={isSaved} onClick={() => toggleSave(o)}><Bookmark size={17} fill={isSaved ? 'currentColor' : 'none'} /> {isSaved ? 'Saved' : 'Save'}</button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {picking && (
        <Dialog title="Lock a piece" onClose={() => setPicking(false)} wide>
          <p>Every outfit will include the piece you choose.</p>
          {CATEGORIES.map((c) => {
            const list = items.filter((i) => i.category === c)
            return list.length > 0 && (
              <section key={c}><h3>{cap(c)}</h3>
                <div className="picker">{list.map((i) => <button key={i.id} aria-pressed={i.id === anchorId} onClick={() => { setAnchorId(i.id); setPicking(false) }}><Picture item={i} /><span>{i.name}</span></button>)}</div>
              </section>
            )
          })}
        </Dialog>
      )}
      {trying && <TryOnDialog outfit={trying} onClose={() => setTrying(null)} />}
    </>
  )
}
