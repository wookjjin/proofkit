import { afterEach, beforeEach, expect, test } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runSnapshotSchema, type RunSnapshot } from '@proofkit/contracts'
import { createServer } from '../app.ts'
import { storage } from '../shared/storage.ts'
import { queue, getRun, storeRun } from './run.storage.ts'
import { coordinator } from './run.coordinator.ts'

const origin = 'http://127.0.0.1:3900'
let root: string
let app: ReturnType<typeof createServer>
let snapshot: RunSnapshot
let url: string

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'proofkit-run-'))
  app = createServer(root, [], [origin])
  const project = (await app.inject({
    method: 'POST', url: '/api/projects', payload: { name: 'Demo', baseUrl: origin },
  })).json()
  url = '/api/projects/' + project.id + '/scenarios'
  const scenario = (await app.inject({ method: 'POST', url, payload: {
    title: 'Demo', steps: [{ action: 'navigate', url: '/' }, { action: 'expectUrl', value: '/' }],
  } })).json()
  snapshot = runSnapshotSchema.parse({ project, scenario })
})
afterEach(async () => {
  await app.close()
  rmSync(root, { recursive: true, force: true })
})

test('invalid input is rejected before scheduling', async () => {
  const headers = { 'if-match': '"1"' }
  for (const steps of [
    [],
    [{ action: 'expectVisible', target: { by: 'role', role: 'unknown', value: 'test' } }],
    [{ action: 'expectVisible', target: { by: 'css', value: 'h1 >> button' } }],
  ]) {
    const item = (await app.inject({ method: 'POST', url, payload: { title: 'Invalid', steps } })).json()
    const res = await app.inject({ method: 'POST', url: '/api/scenarios/' + item.id + '/runs', headers })
    expect(res.statusCode).toBe(400)
  }
  const path = '/api/scenarios/' + snapshot.scenario.id + '/runs'
  expect((await app.inject({ method: 'POST', url: path })).statusCode).toBe(412)
  expect((await app.inject({ method: 'POST', url: path, headers, payload: { steps: [] } })).statusCode).toBe(400)
  expect((await app.inject('/api/projects/' + snapshot.project.id + '/runs')).json()).toEqual([])
})

test('queued and running records become interrupted after restart', async () => {
  const db = storage(root)
  const pending = queue(db, snapshot)
  const active = queue(db, snapshot)
  active.status = 'running'
  storeRun(db, active)
  await app.close()
  app = createServer(root)
  await app.ready()
  for (const id of [pending.id, active.id]) {
    const run = getRun(db, id)
    expect(run).toMatchObject({ status: 'failed', failureKind: 'interrupted', error: 'INTERRUPTED' })
    expect(run.stepResults.every(s => s.status === 'skipped')).toBe(true)
    expect(run.completedAt).toBeTruthy()
  }
})

test('launcher error releases the single execution slot and persists failure', async () => {
  const db = storage(root)
  const runs = coordinator(db, [origin], async () => { throw new Error('test launch failure') })
  for (let i = 0; i < 2; i++) {
    const result = runs.submit(snapshot.scenario.id, '"1"')
    await runs.close()
    expect(getRun(db, result.id)).toMatchObject({ status: 'failed', failureKind: 'infrastructure', error: 'RUNNER_ERROR' })
  }
})

test('duplicate, out-of-order and unrelated steps cannot advance the snapshot', async () => {
  const db = storage(root)
  const runs = coordinator(db, [origin], async (run, _dir, _deadline, _signal, receive) => {
    const [a, b] = run.stepResults
    receive!({ type: 'step.started', stepId: b.stepId })
    receive!({ type: 'step.started', stepId: a.stepId })
    receive!({ type: 'step.started', stepId: a.stepId })
    receive!({ type: 'step.passed', stepId: a.stepId, durationMs: 8 })
    receive!({ type: 'step.passed', stepId: a.stepId, durationMs: 80 })
    const disk = getRun(db, run.id)
    expect(disk.seq).toBe(3)
    expect(disk.stepResults.map(s => s.status)).toEqual(['passed', 'pending'])
    return 'INTERRUPTED'
  })
  const { id } = runs.submit(snapshot.scenario.id, '"1"')
  await runs.close()
  expect(getRun(db, id)).toMatchObject({ seq: 4, failureKind: 'interrupted' })
})
