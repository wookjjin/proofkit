import { reviewedDemo, reviewSteps } from './generation.review.ts'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi, afterEach } from 'vitest'
import { createServer } from '../app.ts'
import { type Generator } from './generation.ts'
import { mockResponse, demoGenerator } from './generation.fixture.ts'
import { openAIGenerator } from './generation.openai.ts'

const payload = { requirements: '  로그인 확인  ' }
const valid = { title: '로그인', description: '', steps: [{ action: 'expectUrl', value: '/login' }] }
const origin = 'http://127.0.0.1:3900'
const cleanups: (() => Promise<void>)[] = []
afterEach(async () => { for (const close of cleanups.splice(0)) await close() })

async function setup(generate?: Generator) {
  const root = await mkdtemp(join(tmpdir(), 'proofkit-ai-'))
  const app = createServer(root, [], [origin], generate)
  cleanups.push(async () => {
    await app.close()
    await rm(root, { recursive: true, force: true })
  })
  const project = (await app.inject({ method: 'POST', url: '/api/projects',
    payload: { name: 'private project', baseUrl: origin + '/demo' } })).json()
  const path = '/api/projects/' + project.id + '/scenarios'
  const post = (data: object = payload) => app.inject({ method: 'POST', url: path + '/generate', payload: data })
  return { app, post, path }
}

test('missing configuration keeps manual creation available', async () => {
  const { app, path, post } = await setup(openAIGenerator('', ''))
  expect((await app.inject('/api/scenarios/generation-status')).json()).toEqual({ configured: false })
  expect((await post()).statusCode).toBe(503)
  expect((await app.inject({ method: 'POST', url: path, payload: valid })).statusCode).toBe(201)
})

test('SDK sends minimal data and strict structured output, never persists generated drafts', async () => {
  let sent = ''
  const { app, path, post } = await setup(openAIGenerator('dummy', 'mock', async (_, init) => {
    sent = String(init?.body)
    return mockResponse(valid)
  }))
  const locatorHints = [{ description: '버튼', target: { by: 'role', role: 'button', value: '로그인' } }]
  const response = await post({ ...payload, locatorHints })
  expect(response.json().draft).toEqual({ ...valid, requirements: '로그인 확인' })
  expect((await app.inject(path)).json()).toEqual([])
  const request = JSON.parse(sent)
  expect(request.store).toBe(false)
  expect(JSON.parse(request.input)).toEqual({ requirements: '로그인 확인', locatorHints, basePath: '/demo' })
  expect(request.text.format.strict).toBe(true)
  expect(request.text.format.schema.properties.steps.items.anyOf).toHaveLength(8)
  expect(sent).not.toMatch(/"oneOf"|"id"|private project|127\.0\.0\.1/)
})

test('invalid inputs blocked before calling provider', async () => {
  const generate = vi.fn(async () => valid)
  const { post } = await setup(generate)
  for (const data of [{ requirements: ' ' }, { requirements: 'a'.repeat(4001) }, { requirements: 'password=hidden' },
    { ...payload, locatorHints: [{ description: '버튼', target: { by: 'role', role: 'invented', value: 'a' } }] },
    { ...payload, locatorHints: Array(21).fill({ description: '버튼', target: { by: 'label', value: 'a' } }) }]) {
    expect((await post(data)).statusCode).toBe(400)
  }
  expect(generate).not.toHaveBeenCalled()
})

test('semantic and schema checks reject unsafe or invalid steps', async () => {
  let steps: object[] = []
  const { post } = await setup(async () => ({ ...valid, steps }))
  for (steps of [[{ action: 'navigate', url: '/' }], Array(31).fill(valid.steps[0]),
    [{ action: 'expectUrl', value: 'https://external.test' }],
    [{ action: 'expectVisible', target: { by: 'css', value: 'a >> b' } }],
    [{ ...valid.steps[0], id: crypto.randomUUID() }], [...valid.steps, { action: 'script' }]]) {
    expect((await post()).json().code).toBe('AI_INVALID_DRAFT')
  }
})

test('stored placeholders block explicit API execution', async () => {
  const { app, path, post } = await setup(demoGenerator())
  const draft = (await post()).json().draft
  const saved = await app.inject({ method: 'POST', url: path, payload: draft })
  expect(saved.statusCode).toBe(201)
  const run = await app.inject({ method: 'POST', url: '/api/scenarios/' + saved.json().id + '/runs',
    headers: { 'if-match': '"1"' } })
  expect(run.statusCode).toBe(400)
  expect(run.body).toContain('테스트 전용')
})

test('concurrent generation is rejected and failure releases lock', async () => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const generate = vi.fn(async () => { await gate; return {} })
  const { post } = await setup(generate)
  const first = post().then(r => r.statusCode)
  await vi.waitFor(() => expect(generate).toHaveBeenCalled())
  expect((await post()).statusCode).toBe(409)
  release()
  expect(await first).toBe(422)
  expect((await post()).statusCode).toBe(422)
})

test('SDK errors and refusals are sanitized', async () => {
  const cases = [
    [mockResponse({}, 'completed', true), 'AI_REFUSAL'],
    [mockResponse(valid, 'incomplete'), 'AI_INCOMPLETE'],
    [mockResponse({}), 'AI_INVALID_DRAFT'],
    [Response.json({ error: { message: 'private reason' } }, { status: 401 }), 'AI_AUTH_ERROR'],
    [Response.json({}, { status: 429 }), 'AI_RATE_LIMITED'],
    [Response.json({}, { status: 500 }), 'AI_PROVIDER_ERROR'],
    [null, 'AI_TIMEOUT'],
  ] as const
  let next: Response | null = null
  const { post } = await setup(openAIGenerator('dummy', 'mock', async () => {
    if (!next) throw new DOMException('private reason', 'AbortError')
    return next
  }))
  for (const [res, code] of cases) {
    next = res
    const response = await post()
    expect(response.json().code).toBe(code)
    expect(response.body).not.toMatch(/private reason|dummy/)
  }
})

test('browser review only accepts the exact read-only demo steps', () => {
  const demo = { ...valid, steps: reviewSteps }
  expect(reviewedDemo(demo)).toEqual(demo)
  for (const steps of [
    [{ action: 'navigate', url: '/other' }, reviewSteps[1]],
    [reviewSteps[0], { action: 'click', target: reviewSteps[1].target }, reviewSteps[1]],
    [reviewSteps[0], { action: 'expectVisible', target: { by: 'text', value: '로그인' } }],
    [...reviewSteps].reverse(),
  ]) expect(() => reviewedDemo({ ...demo, steps })).toThrow()
})
