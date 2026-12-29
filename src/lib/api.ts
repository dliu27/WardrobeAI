import type { Data, Op } from './store.ts'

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

export const getData = () => call<Data>('/api/data')
export const saveOps = (ops: Op[]) => call<Op[]>('/api/data', ops)
