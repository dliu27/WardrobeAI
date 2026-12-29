import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { CATEGORIES, COLORS, OCCASIONS, VIBES, WARMTHS } from '../src/lib/types.ts'

export const PHOTO_NAME = /^[\w-]+\.(jpg|png|webp)$/
const RASTER = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/
const isImage = (s: string) => RASTER.test(s) || s.startsWith('data:image/svg+xml,') || (s.startsWith('/photos/') && PHOTO_NAME.test(s.slice(8)))

const id = z.string().min(1).max(600)
const ids = z.array(id).max(5000)
const base = { id, createdAt: z.number() }
const image = z.string().refine(isImage, 'Unsupported image')
const occasion = z.enum(OCCASIONS)
const ROWS = {
  items: z.object({ ...base, image, name: z.string().max(200), category: z.enum(CATEGORIES), color: z.enum(COLORS), vibe: z.enum(VIBES), warmth: z.enum(WARMTHS), sample: z.boolean().optional() }),
  saved: z.object({ ...base, key: z.string(), itemIds: ids, occasion, name: z.string().max(200) }),
  trips: z.object({ ...base, name: z.string().max(200), itemIds: ids, packedIds: ids }),
  bodies: z.object({ ...base, image }),
  tryons: z.object({ ...base, image }),
}
const op = <S extends keyof typeof ROWS>(s: S) => z.object({ store: z.literal(s), put: ROWS[s].optional(), del: id.optional() })
export const Ops = z.array(z.discriminatedUnion('store', [op('items'), op('saved'), op('trips'), op('bodies'), op('tryons')])).min(1).max(5000)
export type Ops = z.infer<typeof Ops>

const Wardrobe = z.object({ items: z.array(ROWS.items), saved: z.array(ROWS.saved), trips: z.array(ROWS.trips), bodies: z.array(ROWS.bodies), tryons: z.array(ROWS.tryons) })
type Wardrobe = z.infer<typeof Wardrobe>
type AnyRow = { id: string; image?: string }

async function writeSafely(file: string, data: string | Buffer) {
  // Write beside the target, flush, then swap: a crash never leaves a half-written file.
  const tmp = `${file}.${randomUUID()}.tmp`
  try {
    const handle = await open(tmp, 'w')
    try { await handle.writeFile(data); await handle.sync() } finally { await handle.close() }
    await rename(tmp, file)
  } catch (err) {
    await rm(tmp, { force: true })
    throw err
  }
}

/** Photos as files, plus wardrobe.json for tags, saved outfits and trips, in one folder. */
export class Storage {
  private queue: Promise<unknown> = Promise.resolve()
  private json: string
  /** Deleted photos stay this long so Undo can bring them back. */
  constructor(readonly dir: string, private graceMs = 60_000) {
    this.json = path.join(dir, 'wardrobe.json')
  }

  /** One at a time, so two writes never overwrite each other. */
  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn)
    this.queue = run.catch(() => {})
    return run
  }

  read(): Promise<Wardrobe> { return this.exclusive(() => this.load()) }

  private async load(): Promise<Wardrobe> {
    if (!existsSync(this.json)) return { items: [], saved: [], trips: [], bodies: [], tryons: [] }
    // Throws on a damaged file instead of treating it as empty and overwriting it.
    return Wardrobe.parse(JSON.parse(await readFile(this.json, 'utf8')))
  }

  /** Apply all operations or none. Returns them with uploaded images replaced by /photos/ URLs. */
  apply(ops: Ops): Promise<Ops> {
    return this.exclusive(async () => {
      const data = await this.load()
      await mkdir(this.dir, { recursive: true })
      const done: Ops = [], created: string[] = [], dropped: string[] = []
      try {
        for (const o of ops) {
          const next = { ...o } as { store: keyof Wardrobe; put?: AnyRow; del?: string }
          const rows = data[o.store] as AnyRow[]
          if (next.put) {
            const m = next.put.image && RASTER.exec(next.put.image)
            if (m) {
              const name = `${randomUUID()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`
              await writeSafely(path.join(this.dir, name), Buffer.from(m[2], 'base64'))
              created.push(name)
              next.put = { ...next.put, image: `/photos/${name}` }
            }
            const at = rows.findIndex((r) => r.id === next.put!.id)
            if (at < 0) rows.push(next.put)
            else { if (rows[at].image !== next.put.image) dropped.push(rows[at].image ?? ''); rows[at] = next.put }
          }
          if (next.del) {
            const at = rows.findIndex((r) => r.id === next.del)
            if (at >= 0) dropped.push(rows.splice(at, 1)[0].image ?? '')
          }
          done.push(next as Ops[number])
        }
        await writeSafely(this.json, JSON.stringify(data, null, 2))
      } catch (err) {
        await Promise.all(created.map((n) => rm(path.join(this.dir, n), { force: true })))
        throw err
      }
      const files = dropped.filter((u) => u.startsWith('/photos/'))
      if (files.length) setTimeout(() => void this.sweep(files).catch((e) => console.error('Photo cleanup failed:', e.message)), this.graceMs).unref()
      return done
    })
  }

  private sweep(urls: string[]) {
    return this.exclusive(async () => {
      const data = await this.load()
      const used = new Set([...data.items, ...data.bodies, ...data.tryons].map((r) => r.image))
      for (const url of urls) if (!used.has(url)) await rm(path.join(this.dir, url.slice(8)), { force: true })
    })
  }
}
