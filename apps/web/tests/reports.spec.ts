import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { reportSchema, runSchema } from '@proofkit/contracts'

test('integrated demo: history, evidence, downloads and historical snapshot', async ({ page, request, baseURL }, info) => {
  test.setTimeout(65000)
  page.setDefaultTimeout(5000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.text().includes('[Vue warn]')) errors.push(m.text()) })
  const baseUrl = 'http://127.0.0.1:' + (Number(new URL(baseURL!).port) + 2100)
  const project = await (await request.post('/api/projects', { data: { name: '주문 관리', baseUrl, timeoutMs: 1600 } })).json()
  const path = '/projects/' + project.id
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const link = (name: string) => page.getByRole('link', { name, exact: true })
  const shot = async (name: string) => {
    if (process.env.PROOFKIT_SHOTS) await page.screenshot({ path: process.env.PROOFKIT_SHOTS + '/' + info.project.name + '-' + name + '.png', fullPage: true })
  }
  await page.goto(path + '/runs')
  await expect(page.getByText('아직 실행한 시나리오가 없습니다.')).toBeVisible()
  async function run(data: object, verdict: string) {
    const item = await (await request.post('/api' + path + '/scenarios', { data })).json()
    await page.goto(path + '/scenarios/' + item.id)
    await button('실행').click()
    await expect(page.getByRole('status')).toContainText(verdict, { timeout: 15000 })
    return item.id as string
  }
  for (const name of ['login-success', 'login-invalid', 'missing-locator']) {
    const fixture = JSON.parse(await readFile(new URL('../../../examples/demo-app/scenarios/' + name + '.json', import.meta.url), 'utf8'))
    await run(fixture, name === 'missing-locator' ? '실패' : '성공')
    if (name === 'login-success') {
      await button('성공 화면 상세 보기').click()
      await expect(page.getByRole('dialog').locator('img')).toHaveJSProperty('naturalWidth', 1280)
      await button('닫기').click()
      await button('보고서 내보내기').click()
      const pending = page.waitForEvent('download')
      await page.getByRole('button', { name: /^JSON/ }).click()
      const report = reportSchema.parse(JSON.parse(await readFile(await (await pending).path(), 'utf8')))
      expect(report.summary.passed).toBe(9)
      expect(report.run.status).toBe('passed')
      expect(JSON.stringify(report)).not.toContain('demo-only')
      await button('닫기').click()
    }
  }
  const scenarioId = await run({ title: '진단 화면 검증', requirements: '결과 확인 <img onerror=alert(1)> | [링크](https://example.test)',
    steps: [{ action: 'navigate', url: '/diagnostics' },
      { action: 'expectVisible', target: { by: 'text', value: '없는 결과' } },
      { action: 'expectUrl', value: '/never' }] }, '실패')
  const runPath = new URL(page.url()).pathname
  const snapshot = runSchema.parse(await (await request.get('/api' + runPath)).json())
  await page.goto(path)
  await expect(page.locator('.history-list li')).toHaveCount(3)
  await link('실행 이력 전체 보기').click()
  const items = page.locator('.history-list li')
  await expect(items).toHaveCount(4)
  await shot('history')
  await page.getByLabel('실행 상태').selectOption('failed')
  await expect(items).toHaveCount(2)
  await page.getByRole('combobox', { name: '시나리오' }).selectOption(scenarioId)
  await expect(items).toHaveCount(1)
  await button('새로고침').click()
  await expect(items).toHaveCount(1)
  await page.setViewportSize({ width: 375, height: 812 })
  await shot('history-mobile')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await items.first().getByRole('link').click()
  await expect(page).toHaveURL(baseURL + runPath)
  const dialog = page.getByRole('dialog')
  await button('실패 화면 상세 보기').click()
  await expect(dialog.locator('img')).toHaveJSProperty('naturalWidth', 1280)
  await button('확대').click()
  await expect(dialog.getByText('125%')).toBeVisible()
  await button('화면에 맞추기').click()
  const png = page.waitForEvent('download')
  await link('PNG 다운로드').click()
  expect((await png).suggestedFilename()).toBe('failure.png')
  await page.keyboard.press('Escape')
  await expect(button('실패 화면 상세 보기')).toBeFocused()
  await button('콘솔 상세 보기').click()
  await page.getByLabel('기록 유형').selectOption('warning')
  await expect(dialog).toContainText('Demo warning')
  await page.getByLabel('기록 유형').selectOption('error')
  await expect(dialog).toContainText('Demo error')
  await expect(dialog).not.toContainText('demo-private')
  await button('닫기').click()
  const metadata = await (await request.get('/api/runs/' + snapshot.id + '/evidence')).json()
  const consoleId = metadata.artifacts.find((item: { type: string }) => item.type === 'console').id
  await page.route('**/evidence/' + consoleId, route => route.fulfill({ json: { damaged: true } }), { times: 1 })
  await button('콘솔 상세 보기').click()
  await expect(dialog.getByRole('alert')).toContainText('읽을 수 없습니다')
  await button('다시 시도').click()
  await expect(dialog).toContainText('Demo warning')
  await button('닫기').click()
  await button('페이지 오류 상세 보기').click()
  await expect(dialog).toContainText('Demo page error')
  await button('닫기').click()
  await button('네트워크 상세 보기').click()
  await expect(dialog).toContainText('HTTP 404')
  await expect(dialog).toContainText('HTTP 500')
  await expect(dialog).not.toContainText('demo-private')
  await shot('network')
  await page.getByLabel('기록 유형').selectOption('requestFailed')
  await expect(dialog.locator('.log-entry')).toHaveCount(1)
  await button('닫기').click()
  expect((await request.delete('/api/scenarios/' + scenarioId)).ok()).toBe(true)
  await page.reload()
  await expect(page.getByText(/원본 시나리오가 삭제/)).toBeVisible()
  await button('보고서 내보내기').click()
  await shot('export')
  for (const ext of ['json', 'md', 'html']) {
    const downloading = page.waitForEvent('download', { timeout: 6000 })
    await dialog.getByRole('button', { name: new RegExp('^' + (ext === 'md' ? 'Markdown' : ext.toUpperCase())) }).click()
    const download = await downloading
    expect(download.suggestedFilename()).toBe('proofkit-' + snapshot.id + '.' + ext)
    const file = info.outputPath('report.' + ext)
    await download.saveAs(file)
    const raw = await readFile(file, 'utf8')
    expect(raw).toContain(snapshot.id)
    expect(raw).not.toContain('demo-private')
    expect(raw).not.toContain('.proofkit/')
    if (ext === 'json') {
      const report = reportSchema.parse(JSON.parse(raw))
      expect(report.run.status).toBe(snapshot.status)
      expect(report.steps).toEqual(snapshot.stepResults)
      expect(report.summary).toEqual({ total: 3, passed: 1, failed: 1, skipped: 1 })
      expect(report.evidence).toHaveLength(5)
    } else {
      expect(raw).toContain('전체 3 / 성공 1 / 실패 1 / 건너뜀 1')
      expect(raw).not.toContain('<img')
      expect(raw).toContain('FAIL')
      if (ext === 'md') expect(raw).not.toContain('[링크](')
      else {
        const reportPage = await page.context().newPage()
        const requests: string[] = []
        reportPage.on('request', req => { if (req.url().startsWith('http')) requests.push(req.url()) })
        await reportPage.goto(pathToFileURL(file).href)
        await expect(reportPage.locator('tbody tr')).toHaveCount(3)
        await expect(reportPage.locator('script,img')).toHaveCount(0)
        await reportPage.emulateMedia({ media: 'print' })
        await expect(reportPage.getByText('진단 기록')).toBeVisible()
        expect(requests).toEqual([])
        await reportPage.getByRole('link', { name: '화면 이미지' }).click()
        await expect(reportPage.locator('.evidence li:focus')).toContainText('실패 화면')
        await reportPage.close()
      }
    }
  }
  await button('닫기').click()
  await expect(button('보고서 내보내기')).toBeFocused()
  expect(errors).toEqual([])
})
