import { randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { createScenarioSchema, paramsSchema, patchScenarioSchema, scenarioSchema, type Scenario, type stepSchema, type z } from '@proofkit/contracts'
import { getProject } from '../projects/project.storage.ts'
import { Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'
import { deleteScenario, findScenario, saveScenario, scenarios } from './scenario.storage.ts'

function assignIds(steps: z.infer<typeof stepSchema>[], old?: Scenario) {
  return steps.map(step => {
    if (step.id && !old?.steps.some(s => s.id === step.id)) {
      throw new Problem(400, 'INVALID_STEP_ID', '기존 단계의 ID만 사용할 수 있습니다.')
    }
    return { ...step, id: step.id ?? randomUUID() }
  })
}

function checkRevision(header: string | undefined, item: Scenario) {
  if (header !== undefined && header !== '"' + item.revision + '"') {
    throw new Problem(412, 'REVISION_CONFLICT', '다른 곳에서 시나리오가 변경되었습니다. 최신 버전을 확인해 주세요.')
  }
}

export function scenarioRoutes(app: FastifyInstance, db: Storage, active: (id: string) => boolean) {
  const path = '/api/projects/:id/scenarios'
  const detail = '/api/scenarios/:id'
  app.get(path, req => scenarios(db, getProject(db, paramsSchema.parse(req.params).id).id))
  app.get(detail, req => findScenario(db, paramsSchema.parse(req.params).id))
  app.post(path, (req, reply) => {
    const project = getProject(db, paramsSchema.parse(req.params).id)
    const data = createScenarioSchema.parse(req.body)
    const now = new Date().toISOString()
    const item = scenarioSchema.parse({
      ...data, id: randomUUID(), projectId: project.id, steps: assignIds(data.steps),
      revision: 1, createdAt: now, updatedAt: now,
    })
    return reply.code(201).send(saveScenario(db, project, item))
  })
  app.patch(detail, req => {
    const old = findScenario(db, paramsSchema.parse(req.params).id)
    checkRevision(req.headers['if-match'], old)
    const patch = patchScenarioSchema.parse(req.body)
    const item = scenarioSchema.parse({
      ...old, ...patch, steps: patch.steps ? assignIds(patch.steps, old) : old.steps,
      revision: old.revision + 1, updatedAt: new Date().toISOString(),
    })
    return saveScenario(db, getProject(db, old.projectId), item)
  })
  app.delete(detail, (req, reply) => {
    const item = findScenario(db, paramsSchema.parse(req.params).id)
    checkRevision(req.headers['if-match'], item)
    if (active(item.id)) throw new Problem(409, 'RUN_ACTIVE', '실행 중인 시나리오는 삭제할 수 없습니다.')
    deleteScenario(db, item.id)
    return reply.code(204).send()
  })
}
