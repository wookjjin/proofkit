import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from '../app.ts'

const port = Number(process.argv[2])
const root = await mkdtemp(join(tmpdir(), 'proofkit-web-'))
const app = createServer(root, ['http://127.0.0.1:' + port])
async function close() {
  await app.close()
  await rm(root, { recursive: true, force: true })
}
process.once('SIGTERM', close)
process.once('SIGINT', close)
await app.listen({ host: '127.0.0.1', port })
