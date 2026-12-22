import { expect, test } from '@playwright/test'
import { evidenceSchema } from '@proofkit/contracts'

test('review diagnostics, open screenshots and download failure trace', async ({ page, request, baseURL }, info) => {
  test.setTimeout(45000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.text().includes('[Vue warn]')) errors.push(msg.text()) })
  const baseUrl = 'http://127.0.0.1:' + (Number(new URL(baseURL!).port) + 2100)
  const project = (await (await request.post('/api/projects', {
    data: { name: 'Evidence', baseUrl, timeoutMs: 1200 },
  })).json()).id
  async function run(pass: boolean) {
    const steps = [
      { action: 'navigate', url: '/diagnostics' },
      { action: 'expectVisible', target: { by: 'text', value: pass ? '진단 완료' : '없는 결과' } },
    ]
    const item = (await (await request.post('/api/projects/' + project + '/scenarios', {
      data: { title: '브라우저 진단', steps },
    })).json()).id
    await page.goto('/projects/' + project + '/scenarios/' + item)
    await page.getByRole('button', { name: '실행', exact: true }).click()
    const name = pass ? '성공' : '실패'
    await expect(page.getByRole('status')).toContainText(name, { timeout: 15000 })
    const link = page.getByRole('link', { name: name + ' 화면 열기' })
    const popup = page.waitForEvent('popup')
    await link.click()
    const image = await popup
    await expect(image.locator('img')).toHaveJSProperty('naturalWidth', 1280)
    await image.close()
    await expect(page.locator('.evidence')).toContainText('요청 실패 1건 · HTTP 오류 2건')
    return '/api' + new URL(page.url()).pathname + '/evidence'
  }
  const traceLink = page.getByRole('link', { name: 'Playwright Trace 다운로드' })
  await run(true)
  await expect(traceLink).toHaveCount(0)
  const path = await run(false)
  const original = evidenceSchema.parse(await (await request.get(path)).json())
  await page.reload()
  const downloading = page.waitForEvent('download')
  await traceLink.click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('trace.zip')
  expect(await download.failure()).toBeNull()
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  if (process.env.PROOFKIT_SHOTS && info.project.name === 'dev-vapor') {
    await download.saveAs(process.env.PROOFKIT_SHOTS + '/trace.zip')
    await page.screenshot({ path: process.env.PROOFKIT_SHOTS + '/evidence.png', fullPage: true })
  }
  await page.route('**' + path, route => route.fulfill({ json: {
    ...original, status: 'partial', artifacts: original.artifacts.filter(a => a.type !== 'trace'),
    issues: ['Trace 파일이 없습니다.'],
  } }))
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('Trace 파일이 없습니다.')
  await expect(traceLink).toHaveCount(0)
  expect(errors).toEqual([])
})
