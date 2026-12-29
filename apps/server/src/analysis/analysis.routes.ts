import type { FastifyInstance } from 'fastify'
import { analysisPreviewQuerySchema, paramsSchema } from '@proofkit/contracts'
import { getRun, runDirectory } from '../runs/run.storage.ts'
import { Problem } from '../shared/errors.ts'
import { storage, type Storage } from '../shared/storage.ts'
import { analysisContext } from './analysis.context.ts'
import { analysisPreviews } from './analysis.preview.ts'

export function analysisRoutes(app: FastifyInstance, db: Storage, savePending: (id: string) => boolean) {
  const previews = analysisPreviews((id, includeRequirements) => {
    if (savePending(id)) throw new Problem(503, 'RUN_SAVE_PENDING', '실행 결과를 저장한 후 다시 시도해 주세요.')
    const run = getRun(db, id)
    return analysisContext(storage(runDirectory(db, run)), run, includeRequirements)
  })
  const timer = setInterval(previews.purge, 60000).unref()
  app.addHook('onClose', async () => { clearInterval(timer); previews.clear() })
  app.get('/api/runs/:id/analysis/preview', { exposeHeadRoute: false }, (req, reply) => {
    reply.header('Cache-Control', 'no-store').header('X-Content-Type-Options', 'nosniff')
    const { id } = paramsSchema.parse(req.params)
    const { includeRequirements } = analysisPreviewQuerySchema.parse(req.query)
    return previews.issue(id, includeRequirements)
  })
}
