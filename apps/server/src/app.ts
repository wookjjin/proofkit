import type { Analyzer } from './analysis/analysis.ts'
import { analysisRoutes } from './analysis/analysis.routes.ts'
import { reportRoutes } from './reports/report.routes.ts'
import { evidenceRoutes } from './evidence/evidence.routes.ts'
import { generationRoutes, type Generator } from './scenarios/generation.ts'
import { runRoutes } from './runs/run.routes.ts'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import type { Health } from '@proofkit/contracts'
import { projectRoutes } from './projects/project.routes.ts'
import { scenarioRoutes } from './scenarios/scenario.routes.ts'
import { registerErrors, Problem } from './shared/errors.ts'
import { maxBytes, storage } from './shared/storage.ts'

const defaultRoot = fileURLToPath(new URL('../../../.proofkit', import.meta.url))

function origins(value?: string) {
  return (value ?? '').split(',').map(s => s.trim()).filter(Boolean)
}

export function createServer(
  root = defaultRoot,
  approved = origins(process.env.PROOFKIT_CHECK_ORIGINS),
  runOrigins = origins(process.env.PROOFKIT_RUN_ORIGINS),
  generate?: Generator,
  db = storage(root),
  analyzer?: Analyzer,
) {
  const app = Fastify({ bodyLimit: maxBytes })
  registerErrors(app)
  app.addHook('onRequest', async req => {
    const { host, origin } = req.headers
    if (!host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host) ||
        (origin !== undefined && origin !== 'http://' + host) ||
        req.headers['sec-fetch-site'] === 'cross-site') {
      throw new Problem(403, 'FORBIDDEN', '허용된 로컬 요청만 처리합니다.')
    }
  })
  app.get('/health', (): Health => ({ status: 'ok' }))
  projectRoutes(app, db, approved)
  const runs = runRoutes(app, db, runOrigins)
  analysisRoutes(app, db, runs.savePending, analyzer)
  reportRoutes(app, db, runs.flush)
  scenarioRoutes(app, db, runs.blocks)
  evidenceRoutes(app, db)
  generationRoutes(app, db, generate)
  return app
}
