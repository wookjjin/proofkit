import { test, expect } from '@playwright/test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import { destinationsAllowed, projectSchema, runnableSchema, scenarioSchema } from '@proofkit/contracts'
import { createServer } from '../app.ts'

const demo = new URL('../../../../examples/demo-app/', import.meta.url)
const listen = { host: '127.0.0.1', port: 0 }

test('persist a manual scenario and assert the local heading after API restart', async ({ page, request }) => {
  const root = await mkdtemp(join(tmpdir(), 'proofkit-spike-'))
  const site = Fastify()
  let api = createServer(root)
  try {
    const html = await readFile(new URL('index.html', demo), 'utf8')
    site.get('/', (_, reply) => reply.type('text/html').send(html))
    const baseUrl = await site.listen(listen)
    const first = await api.listen(listen)
    const created = await request.post(first + '/api/projects', { data: { name: 'Demo', baseUrl } })
    expect(created.status()).toBe(201)
    const project = projectSchema.parse(await created.json())
    const projectPath = '/api/projects/' + project.id
    const draft = JSON.parse(await readFile(new URL('scenario.json', demo), 'utf8'))
    const saved = await request.post(first + projectPath + '/scenarios', { data: draft })
    expect(saved.status()).toBe(201)
    const item = scenarioSchema.parse(await saved.json())
    const detail = '/api/scenarios/' + item.id

    await api.close()
    api = createServer(root)
    const second = await api.listen(listen)
    const restored = projectSchema.parse(await (await request.get(second + projectPath)).json())
    const scenario = runnableSchema.parse(await (await request.get(second + detail)).json())
    expect(restored).toEqual(project)
    expect(scenario).toEqual(item)
    expect(destinationsAllowed(restored, scenario)).toBe(true)
    await page.context().route('**/*', route =>
      route.request().url() === baseUrl + '/' ? route.continue() : route.abort())

    // Deliberately limited to the fixed, reviewed demo fixture.
    const [navigate, check] = scenario.steps
    if (scenario.steps.length !== 2 || navigate.action !== 'navigate' ||
        check.action !== 'expectVisible' || check.target.by !== 'role' || check.target.role !== 'heading') {
      throw new Error('Unsupported demo steps')
    }
    const url = new URL(navigate.url, restored.baseUrl).href
    expect(url).toBe(baseUrl + '/')
    await page.goto(url, { timeout: restored.timeoutMs })
    await expect(page.getByRole('heading', { name: check.target.value, exact: true })).toBeVisible()

    // Negative control must fail specifically because the requested element is absent.
    const missing = page.getByRole('heading', { name: 'Missing heading', exact: true })
    await expect(expect(missing).toBeVisible({ timeout: 300 })).rejects.toThrow(/element\(s\) not found/i)

    expect((await request.delete(second + detail)).status()).toBe(204)
    expect((await request.delete(second + projectPath)).status()).toBe(204)
  } finally {
    await api.close()
    await site.close()
    await rm(root, { recursive: true, force: true })
  }
})
