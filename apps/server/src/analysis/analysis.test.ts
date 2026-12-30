import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { analysisRecordSchema, runSnapshotSchema, type AnalysisContext, type Run } from '@proofkit/contracts'
import { createServer } from '../app.ts'
import { storage, type Storage } from '../shared/storage.ts'
import { finish, queue, runDirectory, storeRun } from '../runs/run.storage.ts'
import { mockResponse } from '../scenarios/generation.fixture.ts'
import { openAIAnalyzer } from './analysis.openai.ts'
import { demoResult } from './analysis.fixture.ts'

let app: ReturnType<typeof createServer>
let root: string
let db: Storage
let run: Run
let path: string
let dir: string
let failures: number
let writes: number
const transport = vi.fn(async (_url: unknown, init?: RequestInit) => {
  const context = JSON.parse(JSON.parse(String(init?.body)).input)
  return mockResponse(demoResult(context))
})
beforeEach(async () => {
  failures = writes = 0
  transport.mockClear()
  root = mkdtempSync(join(tmpdir(), 'proofkit-analyses-'))
  const disk = storage(root)
  db = { ...disk, write(data, ...parts) {
    if (parts.includes('analyses')) {
      writes++
      if (failures-- > 0) throw new Error('private file path')
    }
    return disk.write(data, ...parts)
  } }
  app = createServer(root, [], [], undefined, db, openAIAnalyzer('test-key', 'test-model', transport))
  const project = (await app.inject({ method: 'POST', url: '/api/projects', payload: {
    name: 'private app', baseUrl: 'http://localhost:3900',
  } })).json()
  const scenario = (await app.inject({ method: 'POST', url: '/api/projects/' + project.id + '/scenarios', payload: {
    title: 'private scenario', requirements: '로그인 확인', steps: [
      { action: 'fill', target: { by: 'label', value: 'email' }, value: 'private-input' },
      { action: 'expectUrl', value: '/private-url' },
    ],
  } })).json()
  run = queue(db, runSnapshotSchema.parse({ project, scenario }))
  run.status = 'failed'
  run.error = 'URL_MISMATCH'
  run.failureKind = 'assertion'
  run.stepResults[0].status = 'passed'
  run.stepResults[1].status = 'running'
  finish(run)
  storeRun(db, run)
  dir = runDirectory(db, run)
  path = '/api/runs/' + run.id
})
afterEach(async () => {
  await app.close()
  rmSync(root, { recursive: true, force: true })
})
const latest = () => app.inject(path + '/analysis')
const history = () => app.inject(path + '/analyses')
const preview = async () => (await app.inject(path + '/analysis/preview?includeRequirements=true')).json()
const submit = (previewId: string, regenerate = false) => app.inject({
  method: 'POST', url: path + '/analysis', payload: { previewId, regenerate },
})
async function save(regenerate = false) {
  const response = await submit((await preview()).previewId, regenerate)
  expect(response.statusCode, response.body).toBe(201)
  return analysisRecordSchema.parse(response.json())
}

test('SDK receives reviewed fields only and storage survives restart without provider', async () => {
  expect((await app.inject('/api/analysis/status')).json()).toEqual({ configured: true })
  expect((await latest()).statusCode).toBe(404)
  expect((await history()).json()).toEqual({ items: [], unreadableCount: 0 })
  const data = await preview()
  transport.mockImplementationOnce(async () => {
    const result = demoResult(data.payload)
    result.summary = 'private-input example@private.test'
    return Response.json({ ...await mockResponse(result).json(), usage: { input_tokens: 80, output_tokens: 21 } })
  })
  const before = readFileSync(join(dir, 'run.json'))
  const response = await submit(data.previewId)
  expect(response.statusCode).toBe(201)
  const record = analysisRecordSchema.parse(response.json())
  expect(record.usage).toEqual({ inputTokens: 80, outputTokens: 21 })
  expect(record.includeRequirements).toBe(true)
  const sent = JSON.parse(String(transport.mock.calls[0][1]?.body))
  expect(sent.store).toBe(false)
  expect(sent.text.format.strict).toBe(true)
  expect(JSON.parse(sent.input)).toEqual(data.payload)
  expect(JSON.stringify(sent)).not.toMatch(/private|localhost|test-key|previewId|runId/)
  const disk = readFileSync(join(dir, 'analyses', record.id + '.json'), 'utf8')
  expect(disk).not.toMatch(/private|example@|test-key|로그인 확인|previewId|instructions/)
  expect(JSON.parse(disk)).toEqual(record)
  expect(readFileSync(join(dir, 'run.json'))).toEqual(before)
  await app.close()
  app = createServer(root, [], [])
  expect((await app.inject('/api/analysis/status')).json()).toEqual({ configured: false })
  for (let i = 0; i < 10; i++) expect((await latest()).json()).toEqual(record)
  expect((await submit((await preview()).previewId, true)).json().code).toBe('AI_NOT_CONFIGURED')
  expect(transport).toHaveBeenCalledTimes(1)
})

test.each([true, false])('ten concurrent approvals produce one provider call, same ID = %s', async same => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const first = await preview()
  transport.mockImplementationOnce(async () => { await gate; return mockResponse(demoResult(first.payload)) })
  const ids = await Promise.all(Array.from({ length: 9 }, async () => same ? first.previewId : (await preview()).previewId))
  const started = submit(first.previewId).then(r => r.statusCode)
  await vi.waitFor(() => expect(transport).toHaveBeenCalledTimes(1))
  try {
    const others = await Promise.all(ids.map(id => submit(id)))
    expect(others.every(r => r.json().code === 'ANALYSIS_IN_PROGRESS')).toBe(true)
    expect((await latest()).statusCode).toBe(404)
  } finally { release() }
  expect(await started).toBe(201)
  expect(transport).toHaveBeenCalledTimes(1)
})

test('new approvals required after history changes, failed regeneration preserves prior record', async () => {
  const stale = await preview()
  expect((await submit(stale.previewId, true)).json().code).toBe('ANALYSIS_REGENERATION_INVALID')
  const one = await save()
  expect((await submit(stale.previewId)).json().code).toBe('ANALYSIS_ALREADY_EXISTS')
  expect((await submit(stale.previewId, true)).json().code).toBe('ANALYSIS_PREVIEW_CHANGED')
  expect(transport).toHaveBeenCalledTimes(1)
  const retry = await preview()
  transport.mockImplementationOnce(async () => mockResponse({}, 'completed', true))
  expect((await submit(retry.previewId, true)).json().code).toBe('AI_REFUSAL')
  expect((await submit(retry.previewId, true)).json().code).toBe('ANALYSIS_PREVIEW_INVALID')
  expect((await latest()).json()).toEqual(one)
  const two = await save(true)
  expect((await history()).json().items).toEqual([two, one])
  expect(transport).toHaveBeenCalledTimes(3)
})

test('damaged or foreign records are isolated and never overwritten', async () => {
  const one = await save()
  const two = await save(true)
  const file = (id: string) => join(dir, 'analyses', id + '.json')
  writeFileSync(file(two.id), '{')
  writeFileSync(file(randomUUID()), JSON.stringify(one))
  const id = randomUUID()
  writeFileSync(file(id), JSON.stringify({ ...one, id, runId: randomUUID() }))
  const result = await latest()
  expect(result.headers['x-proofkit-unreadable-analyses']).toBe('3')
  expect(result.json()).toEqual(one)
  writeFileSync(file(one.id), JSON.stringify({ ...one, evidenceRefs: ['step-1'] }))
  expect((await latest()).json().code).toBe('ANALYSIS_UNREADABLE')
  expect((await history()).json()).toEqual({ items: [], unreadableCount: 4 })
  expect(readFileSync(file(two.id), 'utf8')).toBe('{')
})

test('storage retries never repeat SDK calls and preserve earlier results', async () => {
  failures = 1
  const first = await save()
  expect(writes).toBe(2)
  failures = 3
  const { previewId } = await preview()
  const failed = await submit(previewId, true)
  expect(failed.json().code).toBe('ANALYSIS_SAVE_FAILED')
  expect(failed.body).not.toContain('private')
  expect(writes).toBe(5)
  expect(transport).toHaveBeenCalledTimes(2)
  expect((await latest()).json()).toEqual(first)
  expect((await submit(previewId, true)).json().code).toBe('ANALYSIS_PREVIEW_INVALID')
  await save(true)
})

test('invalid, reused and changed approvals cannot send arbitrary input', async () => {
  const { previewId } = await preview()
  const res = await app.inject({ method: 'POST', url: path + '/analysis',
    payload: { previewId, regenerate: false, payload: 'private' } })
  expect(res.statusCode).toBe(400)
  run.durationMs = 12345
  storeRun(db, run)
  expect((await submit(previewId)).json().code).toBe('ANALYSIS_PREVIEW_CHANGED')
  expect((await submit(previewId)).json().code).toBe('ANALYSIS_PREVIEW_INVALID')
  run.status = 'passed'
  storeRun(db, run)
  expect((await submit(randomUUID())).statusCode).toBe(409)
  expect(transport).not.toHaveBeenCalled()
})

test('refusals, invalid evidence, outages and timeouts are sanitized with no SDK retries', async () => {
  const context: AnalysisContext = (await preview()).payload
  const forged = demoResult(context)
  forged.causes[0].evidenceRefs = ['console-99']
  const cases = [
    [mockResponse(forged), 'AI_INVALID_ANALYSIS'],
    [mockResponse({}, 'completed', true), 'AI_REFUSAL'],
    [mockResponse({}, 'incomplete'), 'AI_INCOMPLETE'],
    [mockResponse({}), 'AI_INVALID_ANALYSIS'],
    [Response.json({ error: { message: 'private' } }, { status: 401 }), 'AI_AUTH_ERROR'],
    [Response.json({}, { status: 429 }), 'AI_RATE_LIMITED'],
    [Response.json({}, { status: 500 }), 'AI_PROVIDER_ERROR'],
    [null, 'AI_TIMEOUT'],
  ] as const
  for (const [response, code] of cases) {
    transport.mockImplementationOnce(async () => {
      if (!response) throw new DOMException('private', 'AbortError')
      return response
    })
    const result = await submit((await preview()).previewId)
    expect(result.json().code).toBe(code)
    expect(result.body).not.toMatch(/private|test-key/)
  }
  expect(transport).toHaveBeenCalledTimes(cases.length)
  expect((await history()).json().items).toEqual([])
})
