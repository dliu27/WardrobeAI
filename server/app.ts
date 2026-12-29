import express from 'express'
import { z } from 'zod'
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

export function createApp() {
  const app = express()
  // These routes spend the owner's API credits, so only answer pages served from this machine.
  app.use('/api', (req, res, next) => {
    if (['localhost', '127.0.0.1'].includes(req.hostname)) next()
    else res.status(403).json({ error: 'Local access only.' })
  })
  app.use('/api', express.json({ limit: '25mb' }))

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
