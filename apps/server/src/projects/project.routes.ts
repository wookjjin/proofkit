import { checkProject } from './project.check.ts'
import { randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { createProjectSchema, destinationsAllowed, paramsSchema, patchProjectSchema, projectSchema } from '@proofkit/contracts'
import { scenarios } from '../scenarios/scenario.storage.ts'
import { conflict, Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'
import { deleteProject, getProject, projectIds, saveProject } from './project.storage.ts'

function origins(baseUrl: string, extra: string[]) {
  return [...new Set([new URL(baseUrl).origin, ...extra])]
}

export function projectRoutes(app: FastifyInstance, db: Storage, approved: string[]) {
  const path = '/api/projects'
  const detail = path + '/:id'
  app.post(detail + '/check', req => {
    if (req.body !== undefined) throw new Problem(400, 'INVALID_REQUEST', '요청 본문은 허용하지 않습니다.')
    return checkProject(getProject(db, paramsSchema.parse(req.params).id), approved)
  })
  app.get(path, () => projectIds(db).map(id => getProject(db, id)))
  app.get(detail, req => getProject(db, paramsSchema.parse(req.params).id))
  app.post(path, (req, reply) => {
    const data = createProjectSchema.parse(req.body)
    const now = new Date().toISOString()
    const project = projectSchema.parse({
      ...data, id: randomUUID(), createdAt: now, updatedAt: now,
      allowedOrigins: origins(data.baseUrl, data.allowedOrigins),
    })
    return reply.code(201).send(saveProject(db, project))
  })
  app.patch(detail, req => {
    const old = getProject(db, paramsSchema.parse(req.params).id)
    const patch = patchProjectSchema.parse(req.body)
    const baseUrl = patch.baseUrl ?? old.baseUrl
    const extra = patch.allowedOrigins ?? old.allowedOrigins.filter(o => o !== new URL(old.baseUrl).origin)
    const project = projectSchema.parse({
      ...old, ...patch, allowedOrigins: origins(baseUrl, extra), updatedAt: new Date().toISOString(),
    })
    if (scenarios(db, old.id).some(item => !destinationsAllowed(project, item))) throw conflict()
    return saveProject(db, project)
  })
  app.delete(detail, (req, reply) => {
    deleteProject(db, paramsSchema.parse(req.params).id)
    return reply.code(204).send()
  })
}
