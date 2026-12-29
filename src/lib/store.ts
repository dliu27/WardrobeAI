import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { BodyPhoto, Item, SavedOutfit, Trip, TryOn } from './types.ts'

interface Schema extends DBSchema {
  items: { key: string; value: Item }
  saved: { key: string; value: SavedOutfit }
  trips: { key: string; value: Trip }
  bodies: { key: string; value: BodyPhoto }
  tryons: { key: string; value: TryOn }
}
export const STORES = ['items', 'saved', 'trips', 'bodies', 'tryons'] as const
export type StoreName = (typeof STORES)[number]
export type Row<S extends StoreName> = Schema[S]['value']

let db: Promise<IDBPDatabase<Schema>> | undefined
const open = () =>
  (db ??= openDB<Schema>('wardrobe-ai', 1, {
    upgrade(d) { for (const s of STORES) d.createObjectStore(s, { keyPath: 'id' }) },
  }))

export const getAll = async <S extends StoreName>(store: S): Promise<Row<S>[]> => (await (await open()).getAll(store)) as Row<S>[]

/** Apply several writes in one transaction: all land, or none do. */
export async function write(ops: { store: StoreName; put?: Row<StoreName>; del?: string }[]) {
  if (!ops.length) return
  const tx = (await open()).transaction([...new Set(ops.map((o) => o.store))], 'readwrite')
  for (const op of ops) {
    const s = tx.objectStore(op.store)
    if (op.put) void s.put(op.put as never)
    if (op.del) void s.delete(op.del)
  }
  await tx.done
}
