import type { FastifyInstance, FastifyReply } from 'fastify'
import { analysisStatusSchema, analysisPreviewQuerySchema, analysisRequestSchema, paramsSchema } from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'
import { runAnalyses, type Analyzer } from './analysis.ts'

export function analysisRoutes(app: FastifyInstance, db: Storage, savePending: (id: string) => boolean, provider?: Analyzer) {
  app.get('/api/analysis/status', (_, reply) => {
    reply.header('Cache-Control', 'no-store')
    return analysisStatusSchema.parse({ configured: !!provider })
  })
  const analyses = runAnalyses(db, savePending, provider)
  const timer = setInterval(analyses.purge, 60000).unref()
  app.addHook('onClose', async () => { clearInterval(timer); analyses.clear() })
  const path = '/api/runs/:id/analysis'
  function runId(params: unknown, reply: FastifyReply) {
    reply.header('Cache-Control', 'no-store').header('X-Content-Type-Options', 'nosniff')
    return paramsSchema.parse(params).id
  }
  app.get(path + '/preview', { exposeHeadRoute: false }, (req, reply) => {
    const id = runId(req.params, reply)
    const { includeRequirements } = analysisPreviewQuerySchema.parse(req.query)
    return analyses.preview(id, includeRequirements)
  })
  app.post(path, async (req, reply) => {
    const id = runId(req.params, reply)
    const record = await analyses.submit(id, analysisRequestSchema.parse(req.body))
    return reply.code(201).send(record)
  })
  app.get(path, (req, reply) => {
    const { record, unreadableCount } = analyses.latest(runId(req.params, reply))
    if (!record) throw new Problem(404, 'ANALYSIS_NOT_FOUND', '아직 저장된 분석이 없습니다.')
    reply.header('X-Proofkit-Unreadable-Analyses', String(unreadableCount))
    return record
  })
  app.get('/api/runs/:id/analyses', (req, reply) => analyses.history(runId(req.params, reply)))
}
