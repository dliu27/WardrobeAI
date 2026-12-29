import express from 'express'
import path from 'node:path'
import { createApp } from './app.ts'

try { process.loadEnvFile() } catch { /* no .env file: fine */ }

const port = Number(process.env.PORT) || 5180
const app = createApp()

if (process.env.NODE_ENV === 'production') {
  const dist = path.resolve('dist')
  app.use(express.static(dist))
  app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')))
} else {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true } })
  app.use(vite.middlewares)
}

app.listen(port, '127.0.0.1', (err?: Error) => {
  if (err) throw err
  console.log(`WardrobeAI: http://localhost:${port}`)
})
