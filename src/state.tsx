import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getAll, STORES, write, type Row, type StoreName } from './lib/store.ts'
import type { Item } from './lib/types.ts'

type Data = { [S in StoreName]: Row<S>[] }
type Op = { store: StoreName; put?: Row<StoreName>; del?: string }
interface Toast { id: number; text: string; undo?: () => void }

interface Wardrobe extends Data {
  ready: boolean
  byId: Map<string, Item>
  /** Persist, then update the screen. Resolves false (with a toast) if storage fails. */
  commit: (ops: Op[]) => Promise<boolean>
  removeItem: (item: Item) => void
  toast: (text: string, undo?: () => void) => void
}

const Ctx = createContext<Wardrobe | null>(null)
export const useWardrobe = () => useContext(Ctx)!
const EMPTY: Data = { items: [], saved: [], trips: [], bodies: [], tryons: [] }
export const newId = () => crypto.randomUUID()

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(EMPTY)
  const [ready, setReady] = useState(false)
  const [current, setCurrent] = useState<Toast | null>(null)
  const n = useRef(0)
  const slot = useRef<HTMLDivElement>(null)

  const toast = useCallback((text: string, undo?: () => void) => setCurrent({ id: ++n.current, text, undo }), [])
  useEffect(() => {
    // Top layer, so a message still shows when a dialog is open.
    if (slot.current?.matches(':popover-open')) slot.current.hidePopover()
    if (!current) return
    slot.current?.showPopover()
    const t = setTimeout(() => setCurrent(null), current.undo ? 7000 : 4000)
    return () => clearTimeout(t)
  }, [current])

  useEffect(() => {
    Promise.all(STORES.map((s) => getAll(s)))
      .then((all) => {
        const next = Object.fromEntries(STORES.map((s, i) => [s, [...all[i]].sort((a, b) => b.createdAt - a.createdAt)])) as unknown as Data
        setData(next)
      })
      .catch(() => toast('This browser is blocking storage, so changes will not be saved.'))
      .finally(() => setReady(true))
  }, [toast])

  const commit = useCallback(async (ops: Op[]) => {
    try {
      await write(ops)
    } catch {
      toast('Could not save. Your browser storage may be full.')
      return false
    }
    setData((d) => {
      const next = { ...d } as Record<StoreName, Row<StoreName>[]>
      for (const { store, put, del } of ops) {
        if (put) next[store] = next[store].some((r) => r.id === put.id) ? next[store].map((r) => (r.id === put.id ? put : r)) : [put, ...next[store]]
        if (del) next[store] = next[store].filter((r) => r.id !== del)
      }
      return next as unknown as Data
    })
    return true
  }, [toast])

  const removeItem = useCallback((item: Item) => {
    const outfits = data.saved.filter((o) => o.itemIds.includes(item.id))
    const trips = data.trips.filter((t) => t.itemIds.includes(item.id))
    const without = (ids: string[]) => ids.filter((id) => id !== item.id)
    void commit([
      { store: 'items', del: item.id },
      ...outfits.map((o): Op => ({ store: 'saved', del: o.id })),
      ...trips.map((t): Op => ({ store: 'trips', put: { ...t, itemIds: without(t.itemIds), packedIds: without(t.packedIds) } })),
    ]).then((ok) => {
      if (!ok) return
      const extra = outfits.length ? ` and ${outfits.length} saved outfit${outfits.length > 1 ? 's' : ''} using it` : ''
      toast(`Removed ${item.name}${extra}`, () => void commit([
        { store: 'items', put: item },
        ...outfits.map((o): Op => ({ store: 'saved', put: o })),
        ...trips.map((t): Op => ({ store: 'trips', put: t })),
      ]))
    })
  }, [data.saved, data.trips, commit, toast])

  const byId = useMemo(() => new Map(data.items.map((i) => [i.id, i])), [data.items])

  return (
    <Ctx.Provider value={{ ...data, ready, byId, commit, removeItem, toast }}>
      {children}
      <div className="toast-slot" role="status" popover="manual" ref={slot}>
        {current && (
          <div className="toast" key={current.id}>
            {current.text}
            {current.undo && <button onClick={() => { current.undo!(); setCurrent(null) }}>Undo</button>}
          </div>
        )}
      </div>
    </Ctx.Provider>
  )
}
