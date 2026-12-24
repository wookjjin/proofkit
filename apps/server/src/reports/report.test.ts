import { afterEach, beforeEach, expect, test } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { reportSchema, runSnapshotSchema, type Run } from '@proofkit/contracts'
import { createServer } from '../app.ts'
import { storage } from '../shared/storage.ts'
import { finish, queue, storeRun } from '../runs/run.storage.ts'

let root: string
let app: ReturnType<typeof createServer>
let run: Run
let url: string
beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'proofkit-export-'))
  app = createServer(root)
  const project = (await app.inject({ method: 'POST', url: '/api/projects', payload: {
    name: 'Demo <script>alert(1)</script>', baseUrl: 'http://localhost:3900',
  } })).json()
  const scenario = (await app.inject({ method: 'POST', url: '/api/projects/' + project.id + '/scenarios', payload: {
    title: '검증 | [example](data:text/html,abc)', requirements: '공유 전 /Users/example/path 확인 private123',
    steps: [
      { action: 'fill', target: { by: 'label', value: 'private-label' }, value: 'private123' },
      { action: 'selectOption', target: { by: 'css', value: 'select' }, value: 'private-option' },
      { action: 'expectUrl', value: '/dashboard?key=private-query' },
    ],
  } })).json()
  run = queue(storage(root), runSnapshotSchema.parse({ project, scenario }))
  url = '/api/runs/' + run.id + '/report?format='
})
afterEach(async () => {
  await app.close()
  rmSync(root, { recursive: true, force: true })
})

test('only final runs with supported formats and intact snapshots are exportable', async () => {
  expect((await app.inject(url + 'html')).statusCode).toBe(409)
  for (const query of ['pdf', '', 'json&format=html', 'markdown&path=foo']) {
    expect((await app.inject(url + query)).statusCode).toBe(400)
  }
  expect((await app.inject('/api/runs/' + randomUUID() + '/report?format=json')).statusCode).toBe(404)
  run.status = 'failed'
  run.failureKind = 'interrupted'
  run.error = 'INTERRUPTED'
  finish(run)
  const db = storage(root)
  storeRun(db, run)
  const report = reportSchema.parse((await app.inject(url + 'json')).json())
  expect(report.run.failureKind).toBe('interrupted')
  expect(report.summary.skipped).toBe(3)
  expect(report.diagnostics).toBeNull()
  expect(report.warnings.join(' ')).toContain('증거가 없습니다')
  db.write({}, 'projects', run.projectId, 'runs', run.id, 'scenario.snapshot.json')
  expect((await app.inject(url + 'html')).json().code).toBe('SNAPSHOT_UNREADABLE')
})

test.each(['json', 'html', 'markdown'])('safe %s export contains only reviewed fields', async format => {
  run.status = 'passed'
  for (const step of run.stepResults) step.status = 'passed'
  finish(run)
  storeRun(storage(root), run)
  const response = await app.inject(url + format)
  expect(response.statusCode).toBe(200)
  expect(response.headers['content-disposition']).toContain('attachment')
  expect(response.headers['cache-control']).toBe('no-store')
  expect(response.body).not.toMatch(/private123|private-label|private-option|private-query|Users|\.proofkit/)
  expect(response.body.match(/콘솔·페이지·네트워크 오류만으로/g)).toHaveLength(1)
  if (format === 'json') expect(reportSchema.parse(response.json()).summary.passed).toBe(3)
  else {
    expect(response.body).not.toContain('<script>')
    expect(response.body).toContain('PASS')
    if (format === 'markdown') expect(response.body).not.toContain('[example](')
  }
})
