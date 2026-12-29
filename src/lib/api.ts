import type { Data, Op } from './store.ts'
import type { Tags } from './types.ts'
import type { Box } from './images.ts'

async function call<T>(path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined)
  } catch {
    throw new Error('The WardrobeAI server is not running.')
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status}).`)
  return json as T
}

export const getStatus = () => call<{ tryOn: boolean }>('/api/status')
export const tagPhoto = (p: { image: string; width: number; height: number }) => call<{ items: (Tags & { box: Box })[] }>('/api/tag', p)
export const tryOn = (body: { person: string; garments: { image: string; label: string }[]; confirmedAdult: boolean }) => call<{ image: string }>('/api/try-on', body)
export const getData = () => call<Data>('/api/data')
export const saveOps = (ops: Op[]) => call<Op[]>('/api/data', ops)
