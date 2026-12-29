import express from 'express'
import { z } from 'zod'
import { Ops, PHOTO_NAME, type Storage } from './storage.ts'
import { tagPhoto, taggingError } from './tagging.ts'
import { generateTryOn, TryOnError } from './tryon.ts'

const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
const image = z.string().regex(DATA_URL)
const parse = (url: string) => {
  const [, mimeType, data] = DATA_URL.exec(url)!
  return { mimeType: mimeType as 'image/jpeg' | 'image/png' | 'image/webp', data }
}

const TagBody = z.object({ image, width: z.number().int().positive(), height: z.number().int().positive() })
const TryOnBody = z.object({
  person: image,
  garments: z.array(z.object({ image, label: z.string().max(120) })).min(1).max(6),
  confirmedAdult: z.literal(true),
})

export function createApp(storage: Storage) {
  const app = express()
  // These routes expose personal photos and spend API credits, so only answer pages served from this machine.
  app.use(['/api', '/photos'], (req, res, next) => {
    if (['localhost', '127.0.0.1'].includes(req.hostname)) next()
    else res.status(403).json({ error: 'Local access only.' })
  })
  app.use('/api', express.json({ limit: '50mb' }))

  const storageError = (res: express.Response, err: unknown) => {
    console.error('Storage error:', err)
    res.status(500).json({ error: 'Could not use the photos folder. Check photos/wardrobe.json and free disk space.' })
  }
  app.get('/api/data', async (_req, res) => {
    try { res.json(await storage.read()) } catch (err) { storageError(res, err) }
  })
  app.post('/api/data', async (req, res) => {
    const ops = Ops.safeParse(req.body)
    if (!ops.success) return void res.status(400).json({ error: 'That change is not valid.' })
    try { res.json(await storage.apply(ops.data)) } catch (err) { storageError(res, err) }
  })
  app.get('/photos/:name', (req, res) => {
    if (!PHOTO_NAME.test(req.params.name)) return void res.sendStatus(404)
    res.set('Cross-Origin-Resource-Policy', 'same-origin')
    // File names are unique per image, so they can be cached for good.
    res.sendFile(req.params.name, { root: storage.dir, maxAge: '1y', immutable: true }, (err) => { if (err && !res.headersSent) res.sendStatus(404) })
  })

  app.get('/api/status', (_req, res) => {
    res.json({ tryOn: Boolean(process.env.GEMINI_API_KEY) })
  })

  app.post('/api/tag', async (req, res) => {
    const body = TagBody.safeParse(req.body)
    if (!body.success) return void res.status(400).json({ error: 'Send a JPEG, PNG or WebP photo.' })
    const { mimeType, data } = parse(body.data.image)
    try {
      res.json({ items: await tagPhoto(mimeType, data, body.data.width, body.data.height) })
    } catch (err) {
      const { status, message } = taggingError(err)
      console.error('Tagging failed:', err instanceof Error ? err.message : err)
      res.status(status).json({ error: message })
    }
  })

  app.post('/api/try-on', async (req, res) => {
    const body = TryOnBody.safeParse(req.body)
    if (!body.success) return void res.status(400).json({ error: 'Choose a full-body photo, confirm it, and pick an outfit.' })
    try {
      const garments = body.data.garments.map((g) => ({ ...parse(g.image), label: g.label }))
      res.json({ image: await generateTryOn(parse(body.data.person), garments) })
    } catch (err) {
      if (err instanceof TryOnError) return void res.status(err.status).json({ error: err.message })
      console.error(err)
      res.status(500).json({ error: 'Something went wrong making the image.' })
    }
  })
  return app
}
