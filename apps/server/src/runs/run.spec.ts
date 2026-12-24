import { basename } from 'node:path'
import { collect } from '../evidence/evidence.collector.ts'
import { test, type Page } from '@playwright/test'
import { httpUrl, runSnapshotSchema, type StepResult } from '@proofkit/contracts'
import { storage } from '../shared/storage.ts'
import { perform, classify } from './run.actions.ts'

async function guard(page: Page, origins: string[]) {
  let blocked = false
  const allowed = (raw: string) => origins.includes(httpUrl(raw)?.origin ?? '')
  const context = page.context()
  context.on('page', popup => {
    blocked = true
    void popup.close().catch(() => {})
  })
  await context.routeWebSocket('**/*', socket => {
    blocked = true
    void socket.close()
  })
  await context.route('**/*', route => {
    if (allowed(route.request().url())) return route.continue()
    blocked = true
    return route.abort()
  })
  // Chromium pauses every redirect hop, including ones not routed again by Playwright.
  const session = await context.newCDPSession(page)
  session.on('Fetch.requestPaused', event => {
    const { requestId, request } = event
    const ok = allowed(request.url)
    if (!ok) blocked = true
    const action = ok ? session.send('Fetch.continueRequest', { requestId })
      : session.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' })
    void action.catch(() => { blocked = true })
  })
  await session.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] })
  return () => blocked || (page.url() !== 'about:blank' && !allowed(page.url()))
}

test('execute reviewed snapshot', async ({ page }) => {
  const db = storage(process.env.PROOFKIT_RUN_DIR!)
  const { project, scenario } = db.read(runSnapshotSchema, 'scenario.snapshot.json')
  await page.setViewportSize(project.viewport)
  const blocked = await guard(page, project.allowedOrigins)
  const results: StepResult[] = scenario.steps.map(s => ({ stepId: s.id, action: s.action, status: 'pending' }))
  const record = () => db.write(results, 'steps.json')
  const evidence = await collect(page, db, basename(process.env.PROOFKIT_RUN_DIR!), scenario.steps,
    () => process.stdout.write('proofkit:checkpoint\n'))
  let passed = false
  try {
    for (const [index, step] of scenario.steps.entries()) {
      evidence.step(step.id)
      const result = results[index]
      result.status = 'running'
      record()
      const start = performance.now()
      try {
        await test.step(step.id, async () => {
          try {
            await perform(page, project, step)
            if (blocked()) throw new Error('Blocked')
          } catch (error) {
            result.error = blocked() ? 'BLOCKED' : classify(step, error)
            throw new Error(result.error)
          }
        })
        result.status = 'passed'
      } catch (error) {
        if (page.isClosed() || !page.context().browser()?.isConnected()) throw new Error('Browser closed')
        result.status = 'failed'
        result.error ??= classify(step, error)
        for (const rest of results.slice(index + 1)) rest.status = 'skipped'
        throw new Error(result.error)
      } finally {
        result.durationMs = Math.round(performance.now() - start)
        record()
        evidence.checkpoint()
      }
    }
    passed = true
  } finally {
    await evidence.finish(passed)
  }
})
