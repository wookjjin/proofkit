import { mkdtempSync, readFileSync, rmSync, writeFileSync, symlinkSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { beforeEach, afterEach, test, expect } from 'vitest'
import { errorSchema, projectSchema, scenarioSchema } from '@proofkit/contracts'
import { createServer } from './app.ts'

let root: string
let app: ReturnType<typeof createServer>
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'proofkit-api-'))
  app = createServer(root)
})
afterEach(async () => {
  await app.close()
  rmSync(root, { recursive: true, force: true })
})

const projects = '/api/projects'
const data = { name: 'Demo', baseUrl: 'http://127.0.0.1:4150' }
const draft = { title: 'Demo', steps: [{ action: 'navigate', url: '/' }] }

async function request(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, status: number, payload?: object) {
  const res = await app.inject({ method, url, payload })
  expect(res.statusCode, res.body).toBe(status)
  if (status === 204) return
  if (status >= 400) errorSchema.parse(res.json())
  return res.json()
}
async function project() {
  return projectSchema.parse(await request('POST', projects, 201, data))
}

test('CRUD, isolation, step identity, restart and protected deletes', async () => {
  const a = await project()
  const b = await project()
  const path = projects + '/' + a.id
  expect(await request('GET', projects, 200)).toHaveLength(2)
  const updated = await request('PATCH', path, 200, { name: 'Changed' })
  expect(updated.name).toBe('Changed')
  const list = path + '/scenarios'
  const item = scenarioSchema.parse(await request('POST', list, 201, draft))
  const detail = '/api/scenarios/' + item.id
  expect(await request('GET', list, 200)).toEqual([item])
  expect(await request('GET', projects + '/' + b.id + '/scenarios', 200)).toEqual([])
  await request('DELETE', path, 409)
  const patch = { steps: [{ action: 'expectUrl', value: data.baseUrl }, ...item.steps] }
  const next = scenarioSchema.parse(await request('PATCH', detail, 200, patch))
  expect(next.revision).toBe(2)
  expect(next.steps[1]).toEqual(item.steps[0])
  await request('PATCH', path, 409, { baseUrl: 'http://localhost:1234' })
  await app.close()
  app = createServer(root)
  expect(await request('GET', path, 200)).toEqual(updated)
  expect(await request('GET', detail, 200)).toEqual(next)
  await request('DELETE', detail, 204)
  await request('GET', detail, 404)
  await request('DELETE', path, 204)
  await request('GET', path, 404)
  mkdirSync(join(root, 'projects', b.id, 'runs'))
  await request('DELETE', projects + '/' + b.id, 409)
})

test('invalid input, ownership, origin and local request checks', async () => {
  const path = projects + '/' + (await project()).id
  const list = path + '/scenarios'
  await request('GET', projects + '/bad', 400)
  await request('GET', projects + '/' + randomUUID() + '/scenarios', 404)
  await request('PATCH', path, 400, { id: randomUUID() })
  await request('PATCH', path, 400, {})
  await request('POST', list, 400, { ...draft, steps: [{ action: 'navigate', url: '//other.test' }] })
  await request('POST', list, 400, { ...draft, steps: [{ ...draft.steps[0], id: randomUUID() }] })
  await request('POST', list, 400, { ...draft, revision: 1 })
  for (const headers of [{ host: 'other.test' }, { origin: 'http://other.test' }]) {
    expect((await app.inject({ method: 'POST', url: projects, headers, payload: data })).statusCode).toBe(403)
  }
})

test('concurrent patches preserve both fields and revision increments', async () => {
  const list = projects + '/' + (await project()).id + '/scenarios'
  const item = await request('POST', list, 201, draft)
  const path = '/api/scenarios/' + item.id
  await Promise.all([{ title: 'A' }, { description: 'B' }].map(body => request('PATCH', path, 200, body)))
  expect(await request('GET', path, 200)).toMatchObject({ title: 'A', description: 'B', revision: 3 })
})

test('damaged data and symbolic links fail closed', async () => {
  const id = (await project()).id
  const file = join(root, 'projects', id, 'project.json')
  writeFileSync(file, '{broken')
  const error = await request('PATCH', projects + '/' + id, 500, { name: 'no' })
  expect(JSON.stringify(error)).not.toContain(root)
  expect(readFileSync(file, 'utf8')).toBe('{broken')
  const alias = randomUUID()
  symlinkSync(join(root, 'projects', id), join(root, 'projects', alias))
  await request('GET', projects + '/' + alias, 500)
})

test('explicit origins, immutable metadata and structured field errors', async () => {
  const path = projects + '/' + (await project()).id
  const list = path + '/scenarios'
  const external = { action: 'navigate', url: 'https://demo.test/start' }
  const updated = await request('PATCH', path, 200, { allowedOrigins: ['https://demo.test/'] })
  expect(updated.allowedOrigins).toEqual([data.baseUrl, 'https://demo.test'])
  const scenario = await request('POST', list, 201, { ...draft, steps: [external] })
  const detail = '/api/scenarios/' + scenario.id
  await request('PATCH', path, 409, { allowedOrigins: [] })
  await request('PATCH', detail, 400, { projectId: randomUUID() })
  await request('PATCH', detail, 400, { steps: [{ ...external, id: randomUUID() }] })
  const error = await request('PATCH', detail, 400, { steps: [{ action: 'fill', value: 'private-value' }] })
  expect(error.details[0].path).toBe('steps.0.target')
  expect(JSON.stringify(error)).not.toContain('private-value')
  expect(await request('GET', detail, 200)).toEqual(scenario)
})

test('malformed JSON, oversized body and unknown route use the error contract', async () => {
  for (const [payload, status] of [['{', 400], ['x'.repeat(1024 * 1024 + 1), 413]] as const) {
    const response = await app.inject({
      method: 'POST', url: projects, headers: { 'content-type': 'application/json' }, payload,
    })
    expect(response.statusCode).toBe(status)
    errorSchema.parse(response.json())
  }
  await request('GET', '/api/unknown', 404)
})

test('conditional edits and deletes reject a stale revision without modifying the scenario', async () => {
  const item = await request('POST', projects + '/' + (await project()).id + '/scenarios', 201, draft)
  const url = '/api/scenarios/' + item.id
  const headers = { 'if-match': '"1"' }
  const edited = await app.inject({ method: 'PATCH', url, headers, payload: { title: 'Current' } })
  expect(edited.statusCode).toBe(200)
  for (const method of ['PATCH', 'DELETE'] as const) {
    const res = await app.inject({ method, url, headers, payload: method === 'PATCH' ? { title: 'Stale' } : undefined })
    expect(res.statusCode).toBe(412)
    expect(errorSchema.parse(res.json()).code).toBe('REVISION_CONFLICT')
  }
  expect(await request('GET', url, 200)).toEqual(edited.json())
})
