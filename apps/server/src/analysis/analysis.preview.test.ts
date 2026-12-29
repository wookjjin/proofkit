import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  analysisContextSchema, analysisPreviewSchema, analysisRequestSchema, analysisResultFor, runSnapshotSchema,
  type Run, type RunSnapshot, type AnalysisPreview,
} from '@proofkit/contracts'
import { createServer } from '../app.ts'
import { storage, type Storage } from '../shared/storage.ts'
import { finish, queue, storeRun, runDirectory } from '../runs/run.storage.ts'
import { emptyEvidence, files } from '../evidence/evidence.storage.ts'
import { analysisContext } from './analysis.context.ts'
import { analysisPreviews } from './analysis.preview.ts'
import { analysisRedactor } from './analysis.redaction.ts'

let root: string
let app: ReturnType<typeof createServer>
let run: Run
let url: string
let snapshot: RunSnapshot
let folder: Storage
const generate = vi.fn(async () => { throw new Error('Unexpected provider call') })
beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'proofkit-analysis-'))
  app = createServer(root, [], [], generate)
  const project = (await app.inject({ method: 'POST', url: '/api/projects', payload: {
    name: 'private project', baseUrl: 'http://private.example.test',
  } })).json()
  const scenario = (await app.inject({ method: 'POST', url: '/api/projects/' + project.id + '/scenarios', payload: {
    title: 'private scenario', requirements: 'Check checkout demo input user@demo.test',
    steps: [
      { action: 'fill', target: { by: 'label', value: 'Email' }, value: 'demo input' },
      { action: 'selectOption', target: { by: 'css', value: 'select' }, value: 'secret-option' },
      { action: 'expectText', target: { by: 'testId', value: 'demo input' }, value: 'expected-private' },
    ],
  } })).json()
  snapshot = runSnapshotSchema.parse({ project, scenario })
  run = queue(storage(root), snapshot)
  run.status = 'failed'
  run.error = 'TEXT_MISMATCH'
  run.failureKind = 'assertion'
  run.stepResults[2].status = 'running'
  finish(run)
  storeRun(storage(root), run)
  folder = storage(runDirectory(storage(root), run))
  url = '/api/runs/' + run.id + '/analysis/preview'
})
afterEach(async () => {
  await app.close()
  rmSync(root, { recursive: true, force: true })
  expect(generate).not.toHaveBeenCalled()
})

function evidence(consoleLogs: unknown[], errors: unknown[] = [], network: unknown[] = []) {
  const data = emptyEvidence(run.id)
  data.status = 'complete'
  for (const [type, items] of [['console', consoleLogs], ['pageerror', errors], ['network', network]] as const) {
    folder.write(items, files[type])
    data.artifacts.push({ id: randomUUID(), runId: run.id, type, fileName: files[type], mimeType: 'application/json',
      sizeBytes: Buffer.byteLength(JSON.stringify(items)), createdAt: run.createdAt })
  }
  folder.write(data, 'evidence.json')
  return data
}
const log = (message: string, stepId?: string) => ({ timestamp: run.createdAt, level: 'error', message, stepId })
const read = (id: string, include: boolean) => analysisContext(folder, { ...run, id }, include)
async function preview(query = ''): Promise<AnalysisPreview> {
  const response = await app.inject(url + query)
  expect(response.statusCode).toBe(200)
  expect(response.headers['cache-control']).toBe('no-store')
  expect(response.body).not.toMatch(/private|demo input|user@demo|secret-option|demo%20input/)
  const body = analysisPreviewSchema.parse(response.json())
  expect(body.summary.payloadBytes).toBe(Buffer.byteLength(JSON.stringify(body.payload)))
  return body
}

test('only explicitly selected notes are sent and no files are written', async () => {
  evidence([log('expected-private demo%20input secret-option'), log('https://private.test/path?secret=value')])
  const disk = () => readdirSync(folder.path()).map(name => readFileSync(folder.path(name), 'utf8'))
  const before = disk()
  const a = await preview()
  expect(a.payload.requirements).toBeUndefined()
  expect(a.excluded).toContain('requirements')
  expect(a.summary.redactedCount).toBeGreaterThan(0)
  const b = await preview('?includeRequirements=true')
  expect(b.payload.requirements).toContain('Check checkout')
  expect(b.previewId).not.toBe(a.previewId)
  expect(disk()).toEqual(before)
  for (const q of ['includeRequirements=1','includeRequirements=true&includeRequirements=false','path=xyz']) {
    expect((await app.inject(url + '?' + q)).statusCode).toBe(400)
  }
  expect((await app.inject(url.replace(run.id, 'invalid'))).statusCode).toBe(400)
  expect((await app.inject(url.replace(run.id, randomUUID()))).statusCode).toBe(404)
})

test('redacts credentials, encoded forms, headers, paths and control characters', () => {
  const { clean } = analysisRedactor(snapshot)
  for (const raw of ['demo input','demo%2520input','demo%20input','demo in\u200bput','secret-option',
    'https://private.test/accounts?secret=private#hidden','/Users/private project/path','C:\\Users\\private\\src',
    'file:///private/test','private@example.com','Bearer private','password=private','api-key: private',
    'SESSION_ID=private','X-Session-Id: private','{"session_id":"private"}','세션 private',
    'private.local:3100','demo+input','sessionId=private','cookie:private','sk-private0123456789','eyJ.test.private','token=private',
    'request headers: private','body=private','비밀번호: private','?x=private','%252Fprivate']) {
    expect(clean(raw, 500)).not.toMatch(/private|demo[ +]input|secret-option/)
  }
  expect(clean('Demo warning', 500)).toBe('Demo warning')
})

test('only committed failures are eligible and damaged snapshots fail closed', async () => {
  for (const status of ['running','queued','passed','cancelled'] as const) {
    storeRun(storage(root), { ...run, status })
    expect((await app.inject(url)).statusCode).toBe(409)
  }
  storeRun(storage(root), run)
  snapshot.scenario.revision++
  folder.write(snapshot, 'scenario.snapshot.json')
  expect((await app.inject(url)).json().code).toBe('SNAPSHOT_MISMATCH')
  folder.write({}, 'scenario.snapshot.json')
  expect((await app.inject(url)).json().code).toBe('SNAPSHOT_UNREADABLE')
})

test('interrupted runs do not manufacture a failed step or evidence', async () => {
  run.failureKind = 'interrupted'
  run.error = 'INTERRUPTED'
  run.stepResults[2].status = 'skipped'
  storeRun(storage(root), run)
  const { payload, warnings } = await preview()
  expect(payload.failedStep).toBeNull()
  expect(payload.evidenceStatus).toBe('unavailable')
  expect(warnings.length).toBeGreaterThan(1)
})

test('deduplicates by step and preserves failed-step priority under the cap', async () => {
  const failed = log('failed target', run.stepResults[2].stepId)
  evidence([...Array.from({ length: 12 }, (_, i) => log('other' + i)), failed, failed, log('wrong', randomUUID())],
    Array.from({ length: 8 }, (_, i) => ({ ...log('page' + i), level: 'pageerror' })),
    Array.from({ length: 14 }, (_, i) => ({ timestamp: run.createdAt, method: 'private', resourceType: 'private',
      url: 'https://private.test/', type: 'httpError', status: 400 + i })))
  const { payload, summary } = await preview()
  expect(payload.diagnostics[0]).toMatchObject({ ref: 'console-13', stepRef: 'step-3', count: 2 })
  expect(payload.diagnostics).toHaveLength(25)
  expect(summary.omittedDiagnostics).toBe(11)
  expect(payload.evidenceStatus).toBe('partial')
})

test('unreadable and foreign diagnostic files never become model data', async () => {
  const data = evidence([{ ...log('private'), extra: true }], [{ ...log('private'), level: 'pageerror' }])
  data.artifacts[1].runId = randomUUID()
  folder.write(data, 'evidence.json')
  const { payload } = await preview()
  expect(payload.evidenceStatus).toBe('partial')
  expect(payload.diagnostics).toEqual([])
})

test('UTF-8 budget retains the failure in a 200 step snapshot', () => {
  const steps = Array.from({ length: 200 }, () => ({
    id: randomUUID(), action: 'expectVisible' as const, target: { by: 'text' as const, value: '한'.repeat(201) },
  }))
  snapshot.scenario.steps = steps
  snapshot.scenario.requirements = '가'.repeat(2000)
  run.stepResults = steps.map((step,i) => ({ stepId: step.id, action: step.action,
    status: i < 180 ? 'passed' : i === 180 ? 'failed' : 'skipped' }))
  folder.write(snapshot, 'scenario.snapshot.json')
  evidence(Array.from({ length: 12 }, (_,i) => log(i + '한'.repeat(510))))
  const { payload, summary } = read(run.id, true)
  expect(payload.steps).toHaveLength(20)
  expect(summary.omittedSteps).toBe(180)
  expect(payload.failedStep).toBe(181)
  expect(payload.requirements).toHaveLength(1000)
  expect(summary.payloadBytes).toBeLessThanOrEqual(16384)
  expect(summary.omittedDiagnostics).toBeGreaterThan(0)
})

test('previews expire, cannot cross runs or restart, and consume once', () => {
  let now = Date.now()
  const store = analysisPreviews(read, () => now)
  const issue = () => store.issue(run.id, false).previewId
  const first = issue()
  expect(() => store.consume(randomUUID(), first)).toThrow()
  expect(() => analysisPreviews(read).consume(run.id, first)).toThrow()
  expect(store.consume(run.id, first).failedStep).toBe(3)
  expect(() => store.consume(run.id, first)).toThrow()
  const expired = issue()
  now += 300000
  expect(() => store.consume(run.id, expired)).toThrow(/만료/)
  const oldest = issue()
  for (let i = 0; i < 100; i++) issue()
  expect(() => store.consume(run.id, oldest)).toThrow()
  const changed = issue()
  evidence([log('new evidence')])
  expect(() => store.consume(run.id, changed)).toThrow(/변경/)
  expect(() => store.consume(run.id, changed)).toThrow()
})

test('strict context, approval and result contracts reject forged references', () => {
  const { payload } = read(run.id, false)
  expect(analysisContextSchema.safeParse({ ...payload, raw: true }).success).toBe(false)
  expect(analysisRequestSchema.safeParse({ previewId: randomUUID(), regenerate: false, payload }).success).toBe(false)
  const schema = analysisResultFor(payload)
  const result = { schemaVersion: 1, summary: '검증 실패', category: 'assertion', confidence: 'medium',
    causes: [{ description: '불일치', evidenceRefs: ['step-3'] }], suggestions: [], limitations: [] }
  expect(schema.parse(result)).toEqual(result)
  for (const evidenceRefs of [['step-4'], ['console-1'], ['step-3','step-3']]) {
    expect(schema.safeParse({ ...result, causes: [{ description: '원인', evidenceRefs }] }).success).toBe(false)
  }
  expect(schema.safeParse({ ...result, category: 'unknown' }).success).toBe(false)
})
