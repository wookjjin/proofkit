import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer as httpServer } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as sleep } from 'node:timers/promises'
import { acceptedSchema, isActive, runSchema, scenarioSchema, type Scenario } from '@proofkit/contracts'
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
  let app = createServer(root, [], origins)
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
  const login = await create(await fixture('login-success'))
  assert.equal((await submit(login, 2)).statusCode, 412)
  const id = await start(login)
  assert.equal((await submit(login)).statusCode, 409)
  assert.equal((await app.inject({ method: 'DELETE', url: '/api/scenarios/' + login.id })).statusCode, 409)
  const first = await wait(id)
  assert.equal(first.status, 'passed', JSON.stringify(first))
  assert(first.stepResults.every(s => s.status === 'passed'))
  const again = await start(login)
  assert.notEqual(id, again)
  await app.inject({ method: 'PATCH', url: '/api/scenarios/' + login.id, payload: { title: 'Edited' } })
  const repeated = await wait(again)
  assert.equal(repeated.status, 'passed')
  assert.equal(repeated.scenarioRevision, 1)
  assert.equal(repeated.scenarioTitle, login.title)
  const invalid = await create(await fixture('login-invalid'))
  assert.equal((await wait(await start(invalid))).status, 'passed')
  const missing = await wait(await start(await create(await fixture('missing-locator'))))
  assert.deepEqual(missing.stepResults.map(s => s.status), ['passed', 'failed', 'skipped'])
  assert.equal(missing.error, 'STEP_TIMEOUT')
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
    assert.equal(result.failureKind, 'assertion')
  }
  assert.equal(hits, 0)
  await app.close()
  app = createServer(root, [], [])
  assert.deepEqual(await get(id), first)
  assert.equal((await submit(invalid)).statusCode, 403)
  assert.equal((await app.inject(prefix + '/runs')).json().length, 8)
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
  const app = createServer(root, [], [baseUrl])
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
    assert.deepEqual(storage(runDirectory(db, run)).list(), ['run.json', 'scenario.snapshot.json'])
    t.diagnostic(expected + ' ' + run.durationMs + ' ms')
  }
})
