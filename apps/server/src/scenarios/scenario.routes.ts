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

export function scenarioRoutes(app: FastifyInstance, db: Storage) {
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
    const patch = patchScenarioSchema.parse(req.body)
    const item = scenarioSchema.parse({
      ...old, ...patch, steps: patch.steps ? assignIds(patch.steps, old) : old.steps,
      revision: old.revision + 1, updatedAt: new Date().toISOString(),
    })
    return saveScenario(db, getProject(db, old.projectId), item)
  })
  app.delete(detail, (req, reply) => {
    deleteScenario(db, paramsSchema.parse(req.params).id)
    return reply.code(204).send()
  })
}
