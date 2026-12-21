import { test, expect } from 'vitest'
import Fastify from 'fastify'
import { checkProject } from './project.check.ts'
import { projectSchema, createProjectSchema, checkSchema } from '@proofkit/contracts'
import { randomUUID } from 'node:crypto'

test('only approved HEAD requests, no redirect following, bounded timeout', async () => {
  const site = Fastify()
  const requests: string[] = []
  site.addHook('onRequest', async req => { requests.push(req.method + ' ' + req.url) })
  site.head('/', (_, reply) => reply.redirect('/other'))
  site.head('/slow', async () => {
    await new Promise(resolve => setTimeout(resolve, 100))
    return ''
  })
  const origin = await site.listen({ host: '127.0.0.1', port: 0 })
  const now = new Date().toISOString()
  const project = projectSchema.parse({
    ...createProjectSchema.parse({ name: 'check', baseUrl: origin, allowedOrigins: [origin] }),
    id: randomUUID(), createdAt: now, updatedAt: now,
  })
  try {
    await expect(checkProject(project, [])).rejects.toMatchObject({ status: 403 })
    expect(checkSchema.parse(await checkProject(project, [origin])).statusCode).toBe(302)
    expect(requests).toEqual(['HEAD /'])
    expect(await checkProject({ ...project, baseUrl: origin + '/other' }, [origin])).toMatchObject({ reachable: true, statusCode: 404 })
    expect(await checkProject({ ...project, baseUrl: origin + '/slow', timeoutMs: 20 }, [origin])).toMatchObject({ reason: 'timeout' })
  } finally { await site.close() }
  expect(await checkProject(project, [origin])).toMatchObject({ reachable: false, reason: 'connection' })
})
