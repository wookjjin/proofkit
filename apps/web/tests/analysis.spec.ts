import { test, expect } from '@playwright/test'
import { analysisHistorySchema } from '@proofkit/contracts'

test('review, cite diagnostics, recover lost responses and revisit older analyses', async ({ page, request, baseURL }, info) => {
  test.setTimeout(60000)
  page.setDefaultTimeout(8000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.text().includes('[Vue warn]')) errors.push(msg.text()) })
  const baseUrl = 'http://127.0.0.1:' + (Number(new URL(baseURL!).port) + 2100)
  const project = (await (await request.post('/api/projects', {
    data: { name: 'Analysis', baseUrl, timeoutMs: 1500 },
  })).json()).id
  const scenario = await (await request.post('/api/projects/' + project + '/scenarios', {
    data: { title: '진단 실패 분석', requirements: '진단 확인 문구', steps: [
      { action: 'navigate', url: '/diagnostics' },
      { action: 'expectVisible', target: { by: 'text', value: '없는 결과' } },
    ] },
  })).json()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const confirm = page.getByLabel('전송할 내용을 확인했습니다.')
  const posts: unknown[] = []
  page.on('request', req => {
    if (req.method() === 'POST' && req.url().endsWith('/analysis')) posts.push(req.postDataJSON())
  })
  await page.goto('/projects/' + project + '/scenarios/' + scenario.id)
  await button('실행').click()
  await expect(page.getByRole('status')).toContainText('실패', { timeout: 15000 })
  const api = '/api' + new URL(page.url()).pathname
  const review = button('전송 내용 검토')
  await review.click()
  await expect(dialog.locator('pre')).not.toContainText('진단 확인 문구')
  await expect(button('승인하고 분석')).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(review).toBeFocused()
  await page.route('**/analysis/preview*', async route => {
    const response = await route.fetch()
    await route.fulfill({ json: { ...await response.json(), expiresAt: new Date(0).toISOString() } })
  }, { times: 1 })
  await review.press('Enter')
  await button('미리보기 갱신').click()
  await confirm.check()
  await page.getByLabel('요구사항 포함').check()
  await expect(dialog.locator('pre')).toContainText('진단 확인 문구')
  await expect(confirm).not.toBeChecked()
  await expect(dialog.locator('pre')).not.toContainText('demo-private')
  expect(posts).toHaveLength(0)
  await confirm.press('Space')
  await button('승인하고 분석').press('Enter')
  await expect(page.locator('.analysis-result')).toContainText('모의 응답')
  expect(posts).toEqual([{ previewId: expect.any(String), regenerate: false }])
  await button('2단계').click()
  await expect(page.locator('#run-step-2')).toBeFocused()
  for (const name of ['페이지 오류 1', '콘솔 1', '네트워크 1']) {
    await button(name).click()
    await expect(dialog.locator('.log-entry').first()).toBeFocused()
    await expect(dialog.locator('.cited')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(button(name)).toBeFocused()
  }
  await button('콘솔 2').click()
  const cited = dialog.locator('.cited')
  await expect(dialog.locator('.log-entry').nth(1)).toBeFocused()
  const originalText = await cited.locator('code').innerText()
  await dialog.locator('select').selectOption('error')
  await expect(cited.locator('code')).toHaveText(originalText)
  await page.keyboard.press('Escape')
  await expect(button('콘솔 2')).toBeFocused()
  await page.route('**/runs/*/evidence/*', route => route.fulfill({ status: 404 }), { times: 1 })
  await button('콘솔 1').click()
  await expect(dialog).toContainText('증거 파일을 읽을 수 없습니다')
  await button('다시 시도').click()
  await expect(dialog.locator('.cited')).toBeFocused()
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 360, height: 800 })
  const regenerate = async () => {
    await button('다시 분석').click()
    await confirm.check()
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    if (process.env.PROOFKIT_SHOTS) await dialog.screenshot({ path: process.env.PROOFKIT_SHOTS + '/' + info.project.name + '-review.png' })
    await button('승인하고 재분석').evaluate((node: HTMLButtonElement) => {
      node.click()
      node.click()
    })
  }
  await page.route('**/runs/*/analysis', async route => {
    await route.fetch()
    await route.abort()
  }, { times: 1 })
  await regenerate()
  await expect(page.locator('.analysis [role=alert]')).toContainText('기록을 확인')
  await button('기록 새로고침').click()
  const history = page.locator('.analysis select')
  await expect(history.locator('option')).toHaveCount(2)
  await page.reload()
  const records = analysisHistorySchema.parse(await (await request.get(api + '/analyses')).json())
  expect(records.items.map(item => item.includeRequirements)).toEqual([false, true])
  await history.selectOption({ index: 1 })
  await expect(history).toHaveValue(records.items[1].id)
  await expect(page.locator('.analysis-result')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (process.env.PROOFKIT_SHOTS) await page.locator('.analysis').screenshot({ path: process.env.PROOFKIT_SHOTS + '/' + info.project.name + '.png' })
  await page.route('**/runs/*/analysis', route => route.fulfill({
    status: 422, json: { code: 'AI_REFUSAL', message: '모델이 분석을 거절했습니다.' },
  }), { times: 1 })
  await regenerate()
  await expect(page.locator('.analysis [role=alert]')).toContainText('거절')
  await expect(history.locator('option')).toHaveCount(2)
  await page.route('**/analysis/status', route => route.fulfill({ json: { configured: false } }))
  await page.route('**/runs/*/analyses', route => {
    const first = records.items[0]
    first.result.category = 'unknown'
    first.result.causes = []
    first.result.summary = '<img src=x onerror=alert(1)>'
    return route.fulfill({ json: { items: records.items, unreadableCount: 1 } })
  })
  expect((await request.delete('/api/scenarios/' + scenario.id, { headers: { 'If-Match': '"' + scenario.revision + '"' } })).ok()).toBe(true)
  await page.reload()
  await expect(page.locator('.analysis')).toContainText('OPENAI_API_KEY')
  await expect(page.locator('.analysis')).toContainText('1건을 읽지')
  await expect(page.locator('.analysis-result')).toContainText('근거 부족')
  await expect(page.locator('.analysis-result')).toContainText('<img')
  await expect(page.locator('.analysis-result img')).toHaveCount(0)
  await button('다시 분석').click()
  await expect(dialog.locator('pre')).toBeVisible()
  await expect(button('승인하고 재분석')).toBeDisabled()
  await button('취소').click()
  expect(posts).toHaveLength(3)
  expect(errors).toEqual([])
})
