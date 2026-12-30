import { demoAnalyzer } from '../analysis/analysis.fixture.ts'
import { replayDemo } from '../scenarios/generation.review.ts'
import { storage } from '../shared/storage.ts'
import { demoGenerator } from '../scenarios/generation.fixture.ts'
import { demoServer } from '../../../../examples/demo-app/server.ts'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from '../app.ts'

const port = Number(process.argv[2])
const root = await mkdtemp(join(tmpdir(), 'proofkit-web-'))
const site = demoServer().listen(port + 100, '127.0.0.1')
const disk = storage(root)
let failTerminal = false
const app = createServer(root, ['http://127.0.0.1:' + port], ['http://127.0.0.1:' + (port + 100)], process.argv[3] === '--review' ? replayDemo() : demoGenerator(), {
  ...disk,
  write(data, ...parts) {
    if (failTerminal && data && typeof data === 'object' && 'completedAt' in data && data.completedAt) {
      throw new Error('Simulated storage failure')
    }
    disk.write(data, ...parts)
  },
}, demoAnalyzer())
app.post('/api/test/storage-fail', () => { failTerminal = true; return { failTerminal } })
app.post('/api/test/storage-restore', () => { failTerminal = false; return { failTerminal } })
// Test-only fault injection: drop the actual SSE socket without stopping the runner.
const streams = new Map<string, import('node:net').Socket>()
app.addHook('onRequest', async req => {
  if (!req.url.endsWith('/events')) return
  const socket = req.raw.socket
  streams.set(req.url, socket)
  socket.once('close', () => {
    if (streams.get(req.url) === socket) streams.delete(req.url)
  })
})
app.post<{ Params: { id: string } }>('/api/test/disconnect/:id', req => {
  const socket = streams.get('/api/runs/' + req.params.id + '/events')
  socket?.destroy()
  return { disconnected: Boolean(socket) }
})

async function close() {
  await app.close()
  site.close()
  await rm(root, { recursive: true, force: true })
}
process.once('SIGTERM', close)
process.once('SIGINT', close)
await app.listen({ host: '127.0.0.1', port })
