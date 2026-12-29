import type { AddressInfo } from 'node:net'
import { request } from 'node:http'
import { beforeAll, describe, expect, it } from 'vitest'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createApp } from '../server/app.ts'
import { Storage } from '../server/storage.ts'

const realFetch = globalThis.fetch
let base = '', port = 0, dir = ''
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'wardrobe-'))
  const s = createApp(new Storage(dir, 50)).listen(0, '127.0.0.1')
  await new Promise((r) => s.once('listening', r))
  port = (s.address() as AddressInfo).port
  base = `http://127.0.0.1:${port}`
  return async () => { s.close(); await rm(dir, { recursive: true }) }
})
const post = (path: string, body: unknown) => realFetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

describe('API', () => {
  it('refuses foreign hosts', async () => {
    const status = await new Promise((r) => request({ port, host: '127.0.0.1', path: '/api/data', headers: { Host: 'evil.example' } }, (x) => r(x.statusCode)).end())
    expect(status).toBe(403)
  })
})

describe('photos folder', () => {
  const JPG = 'data:image/jpeg;base64,/9j/4AAQ'
  const item = (id: string, image = JPG) => ({ id, image, name: 'Tee', category: 'tops', color: 'white', vibe: 'casual', warmth: 'light', createdAt: 1 })
  const save = async (ops: unknown) => (await post('/api/data', ops)).json()
  const photos = async () => (await readdir(dir)).filter((f) => f.endsWith('.jpg'))

  it('stores the image as a file and survives a restart', async () => {
    const [{ put }] = await save([{ store: 'items', put: item('a') }])
    expect(put.image).toMatch(/^\/photos\/[\w-]+\.jpg$/)
    expect(Buffer.from(await (await realFetch(base + put.image)).arrayBuffer()).toString('base64')).toBe('/9j/4AAQ')
    expect((await new Storage(dir).read()).items[0].name).toBe('Tee')
    expect(await readFile(path.join(dir, 'wardrobe.json'), 'utf8')).not.toContain('base64')
  })
  it('keeps every one of many simultaneous writes', async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => save([{ store: 'items', put: item(`n${i}`) }])))
    expect((await new Storage(dir).read()).items.length).toBe(21)
  })
  it('allows undo, then deletes the file', async () => {
    const [{ put }] = await save([{ store: 'items', put: item('u') }])
    const file = put.image.slice(8)
    await save([{ store: 'items', del: 'u' }])
    await save([{ store: 'items', put }])
    await new Promise((r) => setTimeout(r, 120))
    expect(await photos()).toContain(file)
    await save([{ store: 'items', del: 'u' }])
    await new Promise((r) => setTimeout(r, 120))
    expect(await photos()).not.toContain(file)
  })
  it('rejects bad rows and path tricks', async () => {
    expect((await post('/api/data', [{ store: 'items', put: item('x', '/photos/../../.env') }])).status).toBe(400)
    expect((await realFetch(base + '/photos/wardrobe.json')).status).toBe(404)
    expect((await realFetch(base + '/photos/..%2Fwardrobe.json')).status).toBe(404)
  })
  it('never overwrites a damaged wardrobe.json', async () => {
    await writeFile(path.join(dir, 'wardrobe.json'), '{ broken')
    expect((await post('/api/data', [{ store: 'items', put: item('z') }])).status).toBe(500)
    expect(await readFile(path.join(dir, 'wardrobe.json'), 'utf8')).toBe('{ broken')
  })
})
