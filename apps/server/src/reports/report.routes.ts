import type { FastifyInstance } from 'fastify'
import { paramsSchema, reportQuery } from '@proofkit/contracts'
import { storage, type Storage } from '../shared/storage.ts'
import { getRun, runDirectory } from '../runs/run.storage.ts'
import { buildReport } from './report.builder.ts'
import { html, markdown } from './report.render.ts'

export function reportRoutes(app: FastifyInstance, db: Storage, flush: (id: string) => void) {
  app.get('/api/runs/:id/report', (req, reply) => {
    const { id } = paramsSchema.parse(req.params)
    const { format } = reportQuery.parse(req.query)
    flush(id)
    const run = getRun(db, id)
    // The app hook accepts only loopback hosts. Reconstruct the origin without forwarding arbitrary headers.
    const [host, port] = req.headers.host!.split(':')
    const origin = 'http://' + (host.toLowerCase() === 'localhost' ? 'localhost' : '127.0.0.1') +
      (port && Number(port) > 0 && Number(port) <= 65535 ? ':' + Number(port) : '')
    const report = buildReport(storage(runDirectory(db, run)), run, origin)
    const mime = { html: 'text/html', markdown: 'text/markdown', json: 'application/json' }[format]
    const ext = format === 'markdown' ? 'md' : format
    return reply.type(mime + '; charset=utf-8').header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Content-Disposition', 'attachment; filename="proofkit-' + id + '.' + ext + '"')
      .send(format === 'html' ? html(report) : format === 'markdown' ? markdown(report) : report)
  })
}
