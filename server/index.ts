import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.ts'
import { Storage } from './storage.ts'

try { process.loadEnvFile() } catch { /* no .env file: fine */ }

const port = Number(process.env.PORT) || 5180
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const app = createApp(new Storage(path.join(root, 'photos')))

if (process.env.NODE_ENV === 'production') {
  const dist = path.join(root, 'dist')
  app.use(express.static(dist))
  app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')))
} else {
  const { createServer } = await import('vite')
  const vite = await createServer({ root, server: { middlewareMode: true, watch: { ignored: ['**/photos/**'] } } })
  app.use(vite.middlewares)
}

app.listen(port, '127.0.0.1', (err?: Error) => {
  if (err) throw err
  console.log(`WardrobeAI: http://localhost:${port}`)
})
