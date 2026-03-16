import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serve } from '@hono/node-server'
import { nanoid } from 'nanoid'

// ─── Storage ────────────────────────────────────────────

interface ShareEntry {
  content: string
  timer: ReturnType<typeof setTimeout>
}

const store = new Map<string, ShareEntry>()
const TTL_MS = 24 * 60 * 60 * 1000 // 24 hours

function save(content: string): string {
  const id = nanoid(6)
  const timer = setTimeout(() => store.delete(id), TTL_MS)
  store.set(id, { content, timer })
  return id
}

function load(id: string): string | undefined {
  return store.get(id)?.content
}

// ─── App ────────────────────────────────────────────────

const app = new Hono()

app.use('*', cors())

app.post('/share', async (c) => {
  const body = await c.req.json<{ content?: string }>()
  if (!body.content || typeof body.content !== 'string') {
    return c.json({ error: 'Missing "content" string in request body' }, 400)
  }

  const id = save(body.content)
  const playgroundBase = process.env['PLAYGROUND_URL'] ?? 'http://localhost:5173'
  return c.json({ id, url: `${playgroundBase}/playground?p=${id}` })
})

app.get('/share/:id', (c) => {
  const content = load(c.req.param('id'))
  if (content === undefined) {
    return c.json({ error: 'Not found' }, 404)
  }
  return c.json({ content })
})

// ─── Start ──────────────────────────────────────────────

const PORT = parseInt(process.env['PORT'] ?? '4000', 10)

serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`Share server listening on http://localhost:${info.port}`)
})
