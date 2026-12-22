import { createReadStream } from 'node:fs'
import type { FastifyInstance } from 'fastify'
import { paramsSchema, idSchema } from '@proofkit/contracts'
import { storage, type Storage } from '../shared/storage.ts'
import { missing } from '../shared/errors.ts'
import { getRun, runDirectory } from '../runs/run.storage.ts'
import { location, readEvidence } from './evidence.storage.ts'

export function evidenceRoutes(app: FastifyInstance, db: Storage) {
  const path = '/api/runs/:id/evidence'
  const detail = paramsSchema.extend({ evidenceId: idSchema })
  function lookup(id: string) {
    const run = getRun(db, id)
    const folder = storage(runDirectory(db, run))
    return { folder, data: readEvidence(folder, run) }
  }
  app.get(path, (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    return lookup(paramsSchema.parse(req.params).id).data
  })
  app.get(path + '/:evidenceId', (req, reply) => {
    const { id, evidenceId } = detail.parse(req.params)
    const { folder, data } = lookup(id)
    const item = data.artifacts.find(a => a.id === evidenceId)
    if (!item) throw missing()
    const file = location(folder, item.type, item.fileName)
    const disposition = item.type === 'trace' ? 'attachment' : 'inline'
    return reply.type(file.mimeType).header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Content-Disposition', disposition + '; filename="' + item.fileName + '"')
      .send(createReadStream(file.path))
  })
}
