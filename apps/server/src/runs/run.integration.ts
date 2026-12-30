import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer as httpServer } from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as sleep } from 'node:timers/promises'
import { demoAnalyzer } from '../analysis/analysis.fixture.ts'
import { analysisRecordSchema, analysisHistorySchema, type AnalysisPreview, analysisPreviewSchema, reportSchema, runEventSchema, evidenceSchema, type EvidenceType, acceptedSchema, isActive, runSchema, scenarioSchema, type Scenario } from '@proofkit/contracts'
import { createServer } from '../app.ts'
import { demoServer } from '../../../../examples/demo-app/server.ts'

test('real Chromium runner via the API', { timeout: 120000 }, async t => {
  const root = await mkdtemp(join(tmpdir(), 'proofkit-runner-'))
  const demo = demoServer().listen(0, '127.0.0.1')
  await once(demo, 'listening')
  let hits = 0
  const other = httpServer((_, res) => { hits++; res.end() }).listen(0, '127.0.0.1')
  await once(other, 'listening')
  const origin = (site: typeof demo) => {
    const addr = site.address()
    assert(addr && typeof addr !== 'string')
    return 'http://127.0.0.1:' + addr.port
  }
  const baseUrl = origin(demo)
  const redirect = httpServer((_, res) => res.writeHead(302, { location: origin(other) }).end()).listen(0, '127.0.0.1')
  await once(redirect, 'listening')
  const origins = [baseUrl, origin(redirect)]
  let app = createServer(root, [], origins, undefined, undefined, demoAnalyzer())
  t.after(async () => {
    await app.close()
    for (const server of [demo, other, redirect]) server.close()
    await rm(root, { recursive: true, force: true })
  })
  const project = (await app.inject({ method: 'POST', url: '/api/projects', payload: {
    name: 'Demo', baseUrl, timeoutMs: 1200, allowedOrigins: origins,
  } })).json()
  const prefix = '/api/projects/' + project.id
  const fixture = async (name: string) => JSON.parse(await readFile(new URL(
    '../../../../examples/demo-app/scenarios/' + name + '.json', import.meta.url), 'utf8'))
  async function create(payload: object) {
    return scenarioSchema.parse((await app.inject({ method: 'POST', url: prefix + '/scenarios', payload })).json())
  }
  const submit = (item: Scenario, revision = item.revision) => app.inject({
    method: 'POST', url: '/api/scenarios/' + item.id + '/runs', headers: { 'if-match': '"' + revision + '"' },
  })
  async function get(id: string) {
    return runSchema.parse((await app.inject('/api/runs/' + id)).json())
  }
  async function wait(id: string) {
    for (let i = 0; i < 250; i++) {
      const run = await get(id)
      if (!isActive(run)) {
        t.diagnostic([run.scenarioTitle, run.status, run.error, run.durationMs].join(' '))
        assert(!JSON.stringify(run).includes('demo-only'))
        return run
      }
      await sleep(100)
    }
    throw new Error('No terminal result')
  }
  async function start(item: Scenario) {
    const res = await submit(item)
    assert.equal(res.statusCode, 202, res.body)
    return acceptedSchema.parse(res.json()).id
  }
  const evidencePath = (id: string) => '/api/runs/' + id + '/evidence'
  const evidence = async (id: string) => evidenceSchema.parse((await app.inject(evidencePath(id))).json())
  async function artifact(id: string, type: EvidenceType) {
    const item = (await evidence(id)).artifacts.find(a => a.type === type)
    assert(item, type)
    const response = await app.inject(evidencePath(id) + '/' + item.id)
    assert.equal(response.statusCode, 200)
    assert.equal(response.rawPayload.length, item.sizeBytes)
    assert.match(String(response.headers['content-type']), new RegExp(item.mimeType))
    return response.rawPayload
  }
  const login = await create(await fixture('login-success'))
  assert.equal((await submit(login, 2)).statusCode, 412)
  const id = await start(login)
  assert.equal((await submit(login)).statusCode, 409)
  assert.equal((await app.inject({ method: 'DELETE', url: '/api/scenarios/' + login.id })).statusCode, 409)
  const first = await wait(id)
  assert.equal(first.status, 'passed', JSON.stringify(first))
  assert(first.stepResults.every(s => s.status === 'passed'))
  const stream = async (cursor: number) => {
    const response = await app.inject({ method: 'GET', url: '/api/runs/' + id + '/events',
      headers: { 'last-event-id': String(cursor) } })
    assert.match(String(response.headers['content-type']), /text\/event-stream/)
    assert(!response.body.includes('demo-only'))
    return response.body
  }
  const messages = (await stream(0)).split('\n').filter(line => line.startsWith('data: '))
    .map(line => runEventSchema.parse(JSON.parse(line.slice(6))))
  assert.equal(messages.length, first.seq)
  assert.deepEqual(messages.map(event => event.seq), messages.map((_, index) => index + 1))
  assert.equal(messages.filter(event => event.type === 'step.passed').length, first.stepResults.length)
  assert.equal(messages.at(-1)?.type, 'run.completed')
  assert(messages.some(event => event.type === 'evidence.saved' && event.payload.type === 'screenshot'))
  const suffix = await stream(messages.length - 1)
  assert.equal(suffix.match(/event: /g)?.length, 1)
  assert.match(suffix, /event: run.completed/)
  const original = await evidence(id)
  assert.equal(original.status, 'complete', JSON.stringify(original))
  assert(!original.artifacts.some(a => a.type === 'trace'))
  const png = await artifact(id, 'screenshot')
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a')
  const again = await start(login)
  assert.notEqual(id, again)
  await app.inject({ method: 'PATCH', url: '/api/scenarios/' + login.id, payload: { title: 'Edited' } })
  const repeated = await wait(again)
  assert.equal(repeated.status, 'passed')
  assert.equal(repeated.scenarioRevision, 1)
  assert.equal(repeated.scenarioTitle, login.title)
  const edited = scenarioSchema.parse((await app.inject('/api/scenarios/' + login.id)).json())
  const noCapture = await start(edited)
  await writeFile(join(root, 'projects', project.id, 'runs', noCapture, 'screenshots'), 'simulate storage failure')
  assert.equal((await wait(noCapture)).status, 'passed')
  const partial = await evidence(noCapture)
  assert.equal(partial.status, 'partial')
  assert(!partial.artifacts.some(a => a.type === 'screenshot'))
  assert.match(partial.issues.join(' '), /화면/)
  const previewPath = (id: string) => '/api/runs/' + id + '/analysis/preview'
  const preview = async (id: string) => {
    const response = await app.inject(previewPath(id))
    assert.equal(response.statusCode, 200, response.body)
    assert.equal(response.headers['cache-control'], 'no-store')
    assert.doesNotMatch(response.body, /demo-private|demo-only|127\.0\.0\.1|private-expected/)
    return analysisPreviewSchema.parse(response.json())
  }
  assert.equal((await app.inject(previewPath(first.id))).statusCode, 409)
  const invalid = await create(await fixture('login-invalid'))
  const negative = await wait(await start(invalid))
  assert.equal(negative.status, 'passed')
  assert.equal((await app.inject(previewPath(negative.id))).statusCode, 409)
  const missing = await wait(await start(await create(await fixture('missing-locator'))))
  assert.deepEqual(missing.stepResults.map(s => s.status), ['passed', 'failed', 'skipped'])
  assert.equal(missing.error, 'STEP_TIMEOUT')
  async function analyze(data: AnalysisPreview, regenerate = false) {
    const response = await app.inject({ method: 'POST', url: '/api/runs/' + data.runId + '/analysis',
      payload: { previewId: data.previewId, regenerate } })
    assert.equal(response.statusCode, 201, response.body)
    const record = analysisRecordSchema.parse(response.json())
    assert.equal(record.model, 'mock-analysis-model')
    assert.deepEqual(record.evidenceRefs, [...data.payload.steps, ...data.payload.diagnostics].map(d => d.ref))
    return record
  }
  const originalPreview = await preview(missing.id)
  assert.equal(originalPreview.payload.failedStep, 2)
  assert.equal(originalPreview.payload.steps[1].locator?.value, 'missing')
  const analysis = await analyze(originalPreview)
  assert.deepEqual(analysis.result.causes[0].evidenceRefs, ['step-2'])
  assert.deepEqual(await get(missing.id), missing)
  const failure = await evidence(missing.id)
  assert.equal(failure.status, 'complete', JSON.stringify(failure))
  assert.equal(failure.artifacts.find(a => a.type === 'screenshot')?.stepId, missing.stepResults[1].stepId)
  assert.equal((await artifact(missing.id, 'trace')).toString('hex', 0, 4), '504b0304')
  assert.equal((await artifact(missing.id, 'screenshot')).toString('hex', 0, 8), '89504e470d0a1a0a')
  assert.equal((await app.inject(evidencePath(again) + '/' + original.artifacts[0].id)).statusCode, 404)
  assert.equal((await app.inject(evidencePath(again) + '/trace.zip')).statusCode, 400)
  const diagnostics = await wait(await start(await create({ title: 'Diagnostics', steps: [
    { action: 'navigate', url: '/diagnostics' },
    { action: 'expectVisible', target: { by: 'text', value: '진단 완료' } },
  ] })))
  assert.equal(diagnostics.status, 'passed')
  const { summary } = await evidence(diagnostics.id)
  t.diagnostic(JSON.stringify(summary))
  assert(summary.consoleErrors && summary.consoleWarnings && summary.pageErrors && summary.failedRequests)
  const network = (await artifact(diagnostics.id, 'network')).toString()
  assert.match(network, /"status":404/)
  assert.match(network, /"status":500/)
  assert.match(network, /requestFailed/)
  assert(!network.includes('demo-private'))
  assert(!(await artifact(diagnostics.id, 'console')).toString().includes('demo-private'))
  assert.match((await artifact(diagnostics.id, 'pageerror')).toString(), /Demo page error/)
  const failing = await create({ title: 'Failed diagnostics', steps: [
    { action: 'navigate', url: '/diagnostics' },
    { action: 'expectVisible', target: { by: 'text', value: '진단 완료' } },
    { action: 'expectText', target: { by: 'css', value: 'body' }, value: 'private-expected' },
  ] })
  const failed = await wait(await start(failing))
  assert.equal(failed.error, 'TEXT_MISMATCH')
  const diagnosticsPreview = await preview(failed.id)
  await analyze(diagnosticsPreview)
  const entries = diagnosticsPreview.payload.diagnostics
  for (const type of ['warning', 'error', 'pageerror', 'requestFailed']) assert(entries.some(d => d.type === type), type)
  for (const code of [404, 500]) assert(entries.some(d => d.type === 'httpError' && d.status === code))
  assert.equal((await app.inject({ method: 'DELETE', url: '/api/scenarios/' + failing.id })).statusCode, 204)
  assert.deepEqual((await preview(failed.id)).payload, diagnosticsPreview.payload)
  const navigate = { action: 'navigate', url: '/login' }
  const expectUrl = { action: 'expectUrl', value: '/wrong' }
  for (const [code, steps] of [
    ['AMBIGUOUS', [navigate, { action: 'click', target: { by: 'css', value: 'input' } }, expectUrl]],
    ['TEXT_MISMATCH', [navigate, { action: 'expectText', target: { by: 'css', value: 'h1' }, value: 'Proofkit' }]],
    ['URL_MISMATCH', [navigate, expectUrl]],
    ['BLOCKED', [{ action: 'navigate', url: origin(redirect) }, expectUrl]],
  ] as const) {
    const result = await wait(await start(await create({ title: code, steps })))
    assert.equal(result.error, code)
    await analyze(await preview(result.id))
    assert.equal(result.failureKind, 'assertion')
  }
  assert.equal(hits, 0)
  await app.close()
  app = createServer(root, [], [], undefined, undefined, demoAnalyzer())
  assert.deepEqual(await get(id), first)
  const report = async (runId: string) => reportSchema.parse((await app.inject('/api/runs/' + runId + '/report?format=json')).json())
  const restored = await report(id)
  assert.equal(restored.run.status, 'passed')
  assert.equal(restored.scenario.title, first.scenarioTitle)
  assert.equal(restored.summary.passed, first.stepResults.length)
  assert(!JSON.stringify(restored).includes('demo-only'))
  assert.match(await stream(1), /event: sync/)
  assert.deepEqual(await evidence(id), original)
  assert.deepEqual(await artifact(id, 'screenshot'), png)
  assert.deepEqual(await evidence(missing.id), failure)
  await rm(join(root, 'projects', project.id, 'runs', missing.id, 'trace.zip'))
  assert.equal((await evidence(missing.id)).status, 'partial')
  const afterRestart = await preview(missing.id)
  assert.notEqual(afterRestart.previewId, originalPreview.previewId)
  assert.equal(afterRestart.payload.evidenceStatus, 'partial')
  const analysisUrl = '/api/runs/' + missing.id + '/analysis'
  assert.deepEqual((await app.inject(analysisUrl)).json(), analysis)
  const later = await analyze(afterRestart, true)
  assert.notEqual(later.id, analysis.id)
  const history = analysisHistorySchema.parse((await app.inject('/api/runs/' + missing.id + '/analyses')).json())
  assert.deepEqual(history.items, [later, analysis])
  const partialReport = await report(missing.id)
  assert.equal(partialReport.evidenceStatus, 'partial')
  assert(!partialReport.evidence.some(item => item.type === 'trace'))
  assert.equal(partialReport.summary.skipped, 1)
  const trace = failure.artifacts.find(a => a.type === 'trace')!
  assert.equal((await app.inject(evidencePath(missing.id) + '/' + trace.id)).statusCode, 404)
  assert.equal((await submit(invalid)).statusCode, 403)
  assert.equal((await app.inject(prefix + '/runs')).json().length, 11)
})

test('child deadline, invalid snapshot and shutdown cleanup', { timeout: 30000 }, async t => {
  const { execute } = await import('./run.runner.ts')
  const { coordinator } = await import('./run.coordinator.ts')
  const { storage } = await import('../shared/storage.ts')
  const { getRun, runDirectory } = await import('./run.storage.ts')
  const root = await mkdtemp(join(tmpdir(), 'proofkit-stop-'))
  const demo = demoServer().listen(0, '127.0.0.1')
  await once(demo, 'listening')
  const addr = demo.address()
  assert(addr && typeof addr !== 'string')
  const baseUrl = 'http://127.0.0.1:' + addr.port
  const app = createServer(root, [], [baseUrl], undefined, undefined, demoAnalyzer())
  t.after(async () => {
    demo.close()
    await app.close()
    await rm(root, { recursive: true, force: true })
  })
  const project = (await app.inject({ method: 'POST', url: '/api/projects', payload: { name: 'Stop', baseUrl } })).json()
  const item = (await app.inject({ method: 'POST', url: '/api/projects/' + project.id + '/scenarios', payload: {
    title: 'Timeout', steps: [{ action: 'navigate', url: '/' }, { action: 'expectUrl', value: '/never' }],
  } })).json()
  const db = storage(root)
  for (const expected of ['RUN_TIMEOUT', 'RUNNER_ERROR', 'INTERRUPTED']) {
    const runs = coordinator(db, [baseUrl], (run, dir, deadline, signal) => {
      if (expected === 'RUNNER_ERROR') storage(dir).write({}, 'scenario.snapshot.json')
      return execute(run, dir, expected === 'RUN_TIMEOUT' ? 2500 : deadline, signal)
    })
    const { id } = runs.submit(item.id, '"1"')
    if (expected === 'INTERRUPTED') {
      await sleep(1200)
      await runs.close()
    }
    for (let i = 0; i < 100 && isActive(getRun(db, id)); i++) await sleep(100)
    const run = getRun(db, id)
    assert.equal(run.error, expected)
    assert.equal(run.status, 'failed')
    const stored = storage(runDirectory(db, run)).list()
    assert(stored.includes('run.json') && stored.includes('scenario.snapshot.json'))
    assert(!stored.includes('playwright') && !stored.includes('steps.json'))
    if (stored.includes('evidence.json')) {
      const data = (await app.inject('/api/runs/' + id + '/evidence')).json()
      assert.notEqual(data.status, 'collecting')
    }
    const url = '/api/runs/' + id + '/analysis'
    const data = await app.inject(url + '/preview')
    if (expected === 'RUNNER_ERROR') assert.equal(data.json().code, 'SNAPSHOT_UNREADABLE')
    else {
      const saved = await app.inject({ method: 'POST', url, payload: { previewId: data.json().previewId, regenerate: false } })
      assert.equal(saved.statusCode, 201, saved.body)
    }
    t.diagnostic(expected + ' ' + run.durationMs + ' ms')
  }
})
