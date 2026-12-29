import { expect, test, type APIRequestContext } from '@playwright/test'

async function scenarioFor(request: APIRequestContext, baseURL: string, slow: boolean) {
  const baseUrl = 'http://127.0.0.1:' + (Number(new URL(baseURL).port) + 2100)
  const project = await (await request.post('/api/projects', {
    data: { name: 'Recovery', baseUrl, timeoutMs: 3600 },
  })).json()
  const scenario = await (await request.post('/api/projects/' + project.id + '/scenarios', {
    data: { title: '로그인 화면 확인', steps: [
      { action: 'navigate', url: '/login' },
      { action: 'expectUrl', value: slow ? '/dashboard' : '/login' },
    ] },
  })).json()
  const path = '/api/scenarios/' + scenario.id
  const headers = { 'If-Match': '"1"' }
  const start = () => request.post(path + '/runs', { headers })
  return { path, headers, start }
}

test('terminal storage outage, retry, changed and deleted original', async ({ page, request, baseURL }, info) => {
  const { path, headers, start } = await scenarioFor(request, baseURL!, false)
  await request.post('/api/test/storage-fail')
  await page.setViewportSize({ width: 375, height: 812 })
  try {
    const { id } = await (await start()).json()
    await page.goto('/runs/' + id)
    await expect(page.getByRole('alert')).toContainText('결과를 저장하지 못했습니다', { timeout: 12000 })
    expect((await start()).status()).toBe(503)
    expect((await request.get('/api/runs/' + id)).status()).toBe(503)
    expect((await request.get('/api/runs/' + id + '/analysis/preview')).status()).toBe(503)
    expect((await request.get('/api/runs/' + id + '/report?format=json')).status()).toBe(503)
    if (process.env.PROOFKIT_SHOTS) await page.screenshot({ path: process.env.PROOFKIT_SHOTS + '/' + info.project.name + '-pending.png' })
  } finally {
    await request.post('/api/test/storage-restore')
  }
  await page.getByRole('button', { name: '다시 시도' }).click()
  await expect(page.getByRole('status')).toContainText('성공')
  const rerun = page.getByRole('button', { name: '다시 실행' })
  await expect(rerun).toBeVisible()
  expect((await request.patch(path, { headers, data: { title: '수정된 시나리오' } })).ok()).toBe(true)
  await page.reload()
  await expect(page.getByRole('link', { name: '최신 버전 검토' })).toBeVisible()
  await expect(rerun).toHaveCount(0)
  expect((await request.delete(path, { headers })).status()).toBe(412)
  expect((await request.delete(path, { headers: { 'If-Match': '"2"' } })).status()).toBe(204)
  await page.reload()
  await expect(page.getByText(/원본 시나리오가 삭제/)).toBeVisible()
  await expect(rerun).toHaveCount(0)
  await expect(page.getByRole('link', { name: '성공 화면 열기' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  if (process.env.PROOFKIT_SHOTS) await page.screenshot({ path: process.env.PROOFKIT_SHOTS + '/' + info.project.name + '-deleted.png', fullPage: true })
})

test('runner finishes while both SSE and REST are offline', async ({ page, request, baseURL }) => {
  const { start } = await scenarioFor(request, baseURL!, true)
  const { id } = await (await start()).json()
  const path = '/api/runs/' + id
  let offline = false
  let failures = 0
  await page.route('**' + path + '**', route => {
    if (!offline) return route.continue()
    failures++
    return route.abort()
  })
  await page.goto('/runs/' + id)
  await expect(page.locator('[aria-current=step]')).toContainText('2', { timeout: 10000 })
  offline = true
  expect((await (await request.post('/api/test/disconnect/' + id)).json()).disconnected).toBe(true)
  await expect(page.getByText(/상태를 불러오지 못했습니다/)).toBeVisible({ timeout: 8000 })
  await expect.poll(async () => (await (await request.get(path)).json()).status).toBe('failed')
  expect(failures).toBeGreaterThanOrEqual(2)
  offline = false
  await expect(page.getByRole('status')).toContainText('실패', { timeout: 10000 })
  await expect(page.getByText('2단계 실패')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Playwright Trace 다운로드' })).toBeVisible()
})

test('manual refresh during reconnect leaves a single live subscription', async ({ page, request, baseURL }) => {
  const { start } = await scenarioFor(request, baseURL!, true)
  const { id } = await (await start()).json()
  await page.goto('/runs/' + id)
  await expect(page.locator('[aria-current=step]')).toContainText('2', { timeout: 10000 })
  expect((await (await request.post('/api/test/disconnect/' + id)).json()).disconnected).toBe(true)
  let subscriptions = 0
  page.on('request', req => { if (req.url().endsWith('/events')) subscriptions++ })
  await page.getByRole('button', { name: '상태 다시 불러오기' }).click()
  await expect(page.getByText('실시간 연결됨')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('실패', { timeout: 10000 })
  expect(subscriptions).toBe(1)
})
