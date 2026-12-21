import { demoGenerator } from '../scenarios/generation.fixture.ts'
import { demoServer } from '../../../../examples/demo-app/server.ts'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from '../app.ts'

const port = Number(process.argv[2])
const root = await mkdtemp(join(tmpdir(), 'proofkit-web-'))
const site = demoServer().listen(port + 100, '127.0.0.1')
const app = createServer(root, ['http://127.0.0.1:' + port], ['http://127.0.0.1:' + (port + 100)], demoGenerator())
async function close() {
  await app.close()
  site.close()
  await rm(root, { recursive: true, force: true })
}
process.once('SIGTERM', close)
process.once('SIGINT', close)
await app.listen({ host: '127.0.0.1', port })
