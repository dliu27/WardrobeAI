import express from 'express'
import { Ops, PHOTO_NAME, type Storage } from './storage.ts'

export function createApp(storage: Storage) {
  const app = express()
  // These routes expose personal photos, so only answer pages served from this machine.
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
  return app
}
