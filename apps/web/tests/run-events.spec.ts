import { test, expect } from '@playwright/test'
import { runEventSchema, runSchema, type RunEvent } from '@proofkit/contracts'

test('live steps, native SSE reconnect, reload and durable failure', async ({ page, context, request, baseURL }, info) => {
  test.setTimeout(35000)
  const events: RunEvent[] = []
  const cursors: string[] = []
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  cdp.on('Network.eventSourceMessageReceived', message => {
    if (message.eventName !== 'sync') events.push(runEventSchema.parse(JSON.parse(message.data)))
  })
  page.on('request', async req => {
    if (req.url().endsWith('/events')) cursors.push((await req.allHeaders())['last-event-id'] ?? '')
  })
  const baseUrl = 'http://127.0.0.1:' + (Number(new URL(baseURL!).port) + 2100)
  const project = await (await request.post('/api/projects', {
    data: { name: 'Live', baseUrl, timeoutMs: 6500 },
  })).json()
  const scenario = await (await request.post('/api/projects/' + project.id + '/scenarios', {
    data: { title: '로그인 버튼 표시 확인', steps: [
      { action: 'navigate', url: '/login' },
      { action: 'expectVisible', target: { by: 'testId', value: 'missing' } },
      { action: 'expectUrl', value: '/dashboard' },
    ] },
  })).json()
  const { id } = await (await request.post('/api/scenarios/' + scenario.id + '/runs', {
    headers: { 'if-match': '"1"' },
  })).json()
  await page.goto('/runs/' + id)
  const current = page.locator('[aria-current="step"]')
  await expect(current).toContainText('2', { timeout: 10000 })
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1')
  await expect(page.getByText('실시간 연결됨')).toBeVisible()
  await expect(page.getByText(/증거 3개/)).toBeVisible()
  expect(events.map(e => e.type)).toContain('step.passed')
  const cursor = events.at(-1)!.seq
  if (process.env.PROOFKIT_SHOTS) {
    console.log(page.url())
    await page.screenshot({ path: process.env.PROOFKIT_SHOTS + '/' + info.project.name + '-live.png' })
  }
  expect(await (await request.post('/api/test/disconnect/' + id)).json()).toEqual({ disconnected: true })
  await expect(page.getByText(/연결이 끊어졌습니다/)).toBeVisible({ timeout: 2000 })
  await expect(page.getByText('실시간 연결됨')).toBeVisible()
  expect(cursors).toContain(String(cursor))
  await page.setViewportSize({ width: 375, height: 812 })
  await page.reload()
  await expect(current).toContainText('2')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  if (process.env.PROOFKIT_SHOTS) await page.screenshot({ path: process.env.PROOFKIT_SHOTS + '/' + info.project.name + '-mobile.png' })
  await expect(page.getByRole('status')).toContainText('실패', { timeout: 12000 })
  expect(events.map(e => e.type)).toEqual(expect.arrayContaining(['step.failed', 'run.completed']))
  expect(events.some(e => e.type === 'evidence.saved' && e.payload.type === 'trace')).toBe(true)
  const run = runSchema.parse(await (await request.get('/api/runs/' + id)).json())
  expect(run.stepResults.map(s => s.status)).toEqual(['passed', 'failed', 'skipped'])
  expect(run.seq).toBe(events.at(-1)!.seq)
  await page.reload()
  await expect(page.getByText('2단계 실패')).toBeVisible()
})
