import { useState, type FormEvent } from 'react'
import { Check, Luggage, Plus, Trash2, UserRound } from 'lucide-react'
import { CATEGORIES, type SavedOutfit, type Trip } from '../lib/types.ts'
import { newId, useWardrobe } from '../state.tsx'
import { cap, Collage, Dialog, Empty, Picture } from '../components/ui.tsx'
import { TryOnDialog } from '../components/TryOn.tsx'
import type { Tab } from '../App.tsx'

export function Saved({ go }: { go: (t: Tab) => void }) {
  const { saved, trips, byId, commit, toast, tryOnEnabled } = useWardrobe()
  const [trying, setTrying] = useState<SavedOutfit | null>(null)
  const [openTrip, setOpenTrip] = useState<string | null>(null)
  const [name, setName] = useState('')
  const trip = trips.find((t) => t.id === openTrip)

  const create = async (e: FormEvent) => {
    e.preventDefault()
    const id = newId()
    if (await commit([{ store: 'trips', put: { id, name: name.trim(), itemIds: [], packedIds: [], createdAt: Date.now() } }])) { setName(''); setOpenTrip(id) }
  }

  return (
    <>
      <div className="head"><h1>Trips</h1>
        <form className="row" onSubmit={create}><input className="field" aria-label="Trip name" placeholder="Name a trip, e.g. Lisbon in May" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /><button className="btn" disabled={!name.trim()}><Plus size={18} /> New list</button></form>
      </div>
      {trips.length === 0 ? <p className="quiet">No packing lists yet. Name a trip to start one from your wardrobe.</p> : (
        <div className="trips">
          {trips.map((t) => (
            <button className="trip" key={t.id} onClick={() => setOpenTrip(t.id)}>
              <Luggage size={20} aria-hidden /><strong>{t.name}</strong>
              <span>{t.itemIds.length ? `${t.packedIds.length} of ${t.itemIds.length} packed` : 'Nothing added yet'}</span>
              <div className="thumbs">{t.itemIds.slice(0, 5).map((id) => byId.get(id)).map((i) => i && <Picture key={i.id} item={i} />)}</div>
              <div className="meter"><i style={{ width: `${t.itemIds.length ? (t.packedIds.length / t.itemIds.length) * 100 : 0}%` }} /></div>
            </button>
          ))}
        </div>
      )}

      <div className="head second"><h1>Saved outfits</h1></div>
      {saved.length === 0 ? <Empty title="No favorites yet" action={<button className="btn" onClick={() => go('outfits')}>Generate outfits</button>}>Save a look you like and it will hang here.</Empty> : (
        <div className="outfits">
          {saved.map((o) => (
            <article className="outfit" key={o.id}>
              <Collage items={o.itemIds.flatMap((id) => byId.get(id) ?? [])} />
              <input className="rename" key={o.name} aria-label="Outfit name" maxLength={60} defaultValue={o.name} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} onBlur={(e) => { const v = e.target.value.trim(); if (!v) e.target.value = o.name; else if (v !== o.name) void commit([{ store: 'saved', put: { ...o, name: v } }]) }} />
              <div className="row">
                {tryOnEnabled && <button className="btn grow" onClick={() => setTrying(o)}><UserRound size={17} /> Try on</button>}
                <button className={`btn ghost ${tryOnEnabled ? '' : 'grow'}`} aria-label={`Delete ${o.name}`} onClick={() => void commit([{ store: 'saved', del: o.id }]).then((ok) => ok && toast(`Deleted ${o.name}`, () => void commit([{ store: 'saved', put: o }])))}><Trash2 size={17} />{!tryOnEnabled && ' Delete'}</button>
              </div>
            </article>
          ))}
        </div>
      )}
      {trying && <TryOnDialog outfit={trying} onClose={() => setTrying(null)} />}
      {trip && <TripDialog trip={trip} onClose={() => setOpenTrip(null)} />}
    </>
  )
}

function TripDialog({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const { items, saved, byId, commit, toast } = useWardrobe()
  const [adding, setAdding] = useState(trip.itemIds.length === 0)
  const save = (patch: Partial<Trip>) => commit([{ store: 'trips', put: { ...trip, ...patch } }])
  const toggleItem = (id: string) => trip.itemIds.includes(id)
    ? save({ itemIds: trip.itemIds.filter((x) => x !== id), packedIds: trip.packedIds.filter((x) => x !== id) })
    : save({ itemIds: [...trip.itemIds, id] })
  const togglePacked = (id: string) => save({ packedIds: trip.packedIds.includes(id) ? trip.packedIds.filter((x) => x !== id) : [...trip.packedIds, id] })
  const list = trip.itemIds.flatMap((id) => byId.get(id) ?? [])
  const groups = (from: typeof items, render: (i: (typeof items)[number]) => React.ReactNode, cls: string) =>
    CATEGORIES.map((c) => { const g = from.filter((i) => i.category === c); return g.length > 0 && <section key={c}><h3>{cap(c)}</h3><div className={cls}>{g.map(render)}</div></section> })

  return (
    <Dialog title={trip.name} onClose={onClose} wide>
      <div className="segments small" role="group" aria-label="Packing view">
        <button aria-pressed={!adding} onClick={() => setAdding(false)}>Pack ({trip.packedIds.length}/{list.length})</button>
        <button aria-pressed={adding} onClick={() => setAdding(true)}>Choose clothes</button>
      </div>
      {adding ? (
        items.length === 0 ? <p className="quiet">Your closet is empty. Add clothes there first.</p> : <>
          {saved.length > 0 && <section><h3>Add a whole outfit</h3><div className="chips wrap">{saved.map((o) => {
            const all = o.itemIds.every((id) => trip.itemIds.includes(id))
            return <button className="chip" key={o.id} disabled={all} onClick={() => void save({ itemIds: [...new Set([...trip.itemIds, ...o.itemIds])] })}>{all ? <Check size={14} /> : <Plus size={14} />}{o.name}</button>
          })}</div></section>}
          {groups(items, (i) => <button key={i.id} aria-pressed={trip.itemIds.includes(i.id)} onClick={() => void toggleItem(i.id)}><Picture item={i} /><span>{i.name}</span></button>, 'picker')}
        </>
      ) : list.length === 0 ? <p className="quiet">Nothing on this list yet. Choose clothes to pack.</p>
        : groups(list, (i) => <label key={i.id} className="pack"><input type="checkbox" checked={trip.packedIds.includes(i.id)} onChange={() => void togglePacked(i.id)} /><Picture item={i} /><span>{i.name}</span></label>, 'packlist')}
      <div className="sheet-foot">
        <button className="btn ghost" onClick={() => { onClose(); void commit([{ store: 'trips', del: trip.id }]).then((ok) => ok && toast(`Deleted ${trip.name}`, () => void commit([{ store: 'trips', put: trip }]))) }}><Trash2 size={17} /> Delete list</button>
        <button className="btn" onClick={onClose}>Done</button>
      </div>
    </Dialog>
  )
}
