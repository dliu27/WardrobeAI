import { openDB } from 'idb'
import { getData, saveOps } from './api.ts'
import type { Item, SavedOutfit, Trip } from './types.ts'

export interface Data { items: Item[]; saved: SavedOutfit[]; trips: Trip[] }
export type StoreName = keyof Data
export type Row<S extends StoreName = StoreName> = Data[S][number]
export interface Op { store: StoreName; put?: Row; del?: string }
export const STORES = ['items', 'saved', 'trips'] as const satisfies readonly StoreName[]

const OLD_DB = 'wardrobe-ai'

/** The first version kept everything in the browser. Move that into the photos folder once. */
async function importFromBrowser(current: Data): Promise<boolean> {
  if (!(await indexedDB.databases()).some((d) => d.name === OLD_DB)) return false
  const db = await openDB(OLD_DB)
  let moved = false
  for (const store of STORES) {
    if (!db.objectStoreNames.contains(store)) continue
    const have = new Set(current[store].map((r) => r.id))
    for (const put of (await db.getAll(store)) as Row[]) {
      if (!have.has(put.id)) await saveOps([{ store, put }]) // one per request keeps uploads small
      await db.delete(store, put.id) // only after the server has it on disk
      moved = true
    }
  }
  // Full-body photos from the removed try-on feature have no home here, so leave them alone.
  const keep = db.objectStoreNames.contains('bodies') && (await db.count('bodies')) > 0
  db.close()
  if (!keep) indexedDB.deleteDatabase(OLD_DB)
  return moved
}

let loading: Promise<Data> | undefined
/** Shared by concurrent callers so the import never runs twice at once. */
export const loadData = () =>
  (loading ??= (async () => {
    const data = await getData()
    return (await importFromBrowser(data)) ? getData() : data
  })().finally(() => { loading = undefined }))
