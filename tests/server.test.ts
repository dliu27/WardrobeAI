import type { AddressInfo } from 'node:net'
import { request } from 'node:http'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.ts'

const PX = 'data:image/png;base64,iVBORw0KGgo='
const realFetch = globalThis.fetch
let base = '', port = 0
beforeAll(async () => {
  const s = createApp().listen(0, '127.0.0.1')
  await new Promise((r) => s.once('listening', r))
  port = (s.address() as AddressInfo).port
  base = `http://127.0.0.1:${port}`
  return () => void s.close()
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })
const post = (path: string, body: unknown) => realFetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const ok = { person: PX, garments: [{ image: PX, label: 'Tee' }], confirmedAdult: true }

describe('API', () => {
  it('requires the photo confirmation', async () => {
    expect((await post('/api/try-on', { ...ok, confirmedAdult: false })).status).toBe(400)
  })
  it('rejects non-images', async () => {
    expect((await post('/api/tag', { image: 'data:text/html;base64,AAAA', width: 1, height: 1 })).status).toBe(400)
  })
  it('refuses foreign hosts', async () => {
    const status = await new Promise((r) => request({ port, host: '127.0.0.1', path: '/api/status', headers: { Host: 'evil.example' } }, (x) => r(x.statusCode)).end())
    expect(status).toBe(403)
  })
  it('says when try-on has no key', async () => {
    vi.stubEnv('GEMINI_API_KEY', '')
    expect((await post('/api/try-on', ok)).status).toBe(503)
  })
  it('sends person then garments and returns the image', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test')
    const mock = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ steps: [{ type: 'model_output', content: [{ type: 'image', mime_type: 'image/png', data: 'QUJD' }] }] }))
    vi.stubGlobal('fetch', mock)
    expect(await (await post('/api/try-on', ok)).json()).toEqual({ image: 'data:image/png;base64,QUJD' })
    const sent = JSON.parse(mock.mock.calls[0][1].body as string)
    expect(sent.input.map((p: { type: string }) => p.type)).toEqual(['image', 'image', 'text'])
    expect(sent.store).toBe(false)
  })
  it('passes on a refusal', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test')
    vi.stubGlobal('fetch', async () => Response.json({ steps: [{ type: 'model_output', content: [{ type: 'text', text: 'Looks under 18' }] }] }))
    const res = await post('/api/try-on', ok)
    expect(res.status).toBe(422)
    expect((await res.json()).error).toContain('under 18')
  })
})
