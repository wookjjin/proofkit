import type { FastifyInstance } from 'fastify'
import { paramsSchema } from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'
import { getProject } from '../projects/project.storage.ts'
import { coordinator } from './run.coordinator.ts'
import { getRun, listRuns, recover } from './run.storage.ts'

export function runRoutes(app: FastifyInstance, db: Storage, approved: string[]) {
  const runs = coordinator(db, approved)
  app.addHook('onReady', async () => recover(db))
  app.addHook('preClose', async () => { await runs.close() })
  app.post('/api/scenarios/:id/runs', (req, reply) => {
    if (req.body !== undefined) throw new Problem(400, 'INVALID_REQUEST', '요청 본문은 허용하지 않습니다.')
    const result = runs.submit(paramsSchema.parse(req.params).id, req.headers['if-match'])
    return reply.code(202).send(result)
  })
  app.get('/api/runs/:id', req => getRun(db, paramsSchema.parse(req.params).id))
  app.get('/api/runs/:id/events', (req, reply) => {
    const run = getRun(db, paramsSchema.parse(req.params).id)
    reply.hijack()
    runs.events.connect(run, Number(req.headers['last-event-id'] ?? 0), reply.raw)
  })
  app.get('/api/projects/:id/runs', req => listRuns(db, getProject(db, paramsSchema.parse(req.params).id).id))
  return runs
}
