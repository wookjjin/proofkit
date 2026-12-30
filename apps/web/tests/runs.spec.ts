import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { analysisRecordSchema, analysisHistorySchema, analysisPreviewSchema, runSchema } from '@proofkit/contracts'

test('explicit run, reload, rerun and failed step', async ({ page, request, baseURL }, info) => {
  test.setTimeout(60000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.text().includes('[Vue warn]')) errors.push(msg.text()) })
  const baseUrl = 'http://127.0.0.1:' + (Number(new URL(baseURL!).port) + 2100)
  const project = (await (await request.post('/api/projects', {
    data: { name: 'Demo', baseUrl, timeoutMs: 1200 },
  })).json()).id
  async function visit(name?: string) {
    const data = name ? JSON.parse(await readFile(new URL(
      '../../../examples/demo-app/scenarios/' + name + '.json', import.meta.url), 'utf8')) : { title: '초안', steps: [] }
    const res = await request.post('/api/projects/' + project + '/scenarios', { data })
    expect(res.status()).toBe(201)
    await page.goto('/projects/' + project + '/scenarios/' + (await res.json()).id)
  }
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const status = page.getByRole('status')
  const shot = async (name: string) => {
    if (process.env.PROOFKIT_SHOTS && info.project.name === 'dev-vapor') {
      await page.screenshot({ path: process.env.PROOFKIT_SHOTS + '/' + name + '.png', fullPage: true })
    }
  }
  await visit()
  await expect(button('실행')).toBeDisabled()
  await visit('login-success')
  await button('실행').click()
  await expect(page).toHaveURL(/\/runs\//)
  const first = page.url()
  await page.reload()
  await expect(status).toContainText('성공', { timeout: 15000 })
  await expect(page.locator('.run-steps li')).toHaveCount(9)
  await expect(page.locator('.analysis')).toHaveCount(0)
  await shot('passed')
  await button('다시 실행').click()
  await expect(page).not.toHaveURL(first)
  await expect(status).toContainText('성공', { timeout: 15000 })
  const history = runSchema.array().parse(await (await request.get('/api/projects/' + project + '/runs')).json())
  expect(history.map(run => run.status)).toEqual(['passed', 'passed'])
  expect(new Set(history.map(run => run.id)).size).toBe(2)
  await visit('missing-locator')
  await button('실행').click()
  await expect(status).toContainText('실패', { timeout: 15000 })
  await expect(page.getByText('건너뜀')).toBeVisible()
  await expect(page.getByText('2단계 실패')).toBeVisible()
  const preview = analysisPreviewSchema.parse(await page.evaluate(async () =>
    (await fetch('/api' + location.pathname + '/analysis/preview')).json()))
  expect(preview.payload.failedStep).toBe(2)
  expect(preview.payload.steps[1].error).toBe('STEP_TIMEOUT')
  expect(preview.payload.requirements).toBeUndefined()
  expect(JSON.stringify(preview.payload)).not.toContain(project)
  const api = '/api/runs/' + preview.runId
  const submit = () => request.post(api + '/analysis', { data: { previewId: preview.previewId, regenerate: false } })
  const results = await Promise.all([submit(), submit()])
  expect(results.map(r => r.status()).sort()).toEqual([201, 409])
  const record = analysisRecordSchema.parse(await (await request.get(api + '/analysis')).json())
  expect(record.result.causes[0].evidenceRefs).toEqual(['step-2'])
  const next = analysisPreviewSchema.parse(await (await request.get(api + '/analysis/preview')).json())
  const saved = await request.post(api + '/analysis', { data: { previewId: next.previewId, regenerate: true } })
  expect(saved.status()).toBe(201)
  const analyses = analysisHistorySchema.parse(await (await request.get(api + '/analyses')).json())
  expect(analyses.items).toEqual([await saved.json(), record])
  await shot('failed')
  await page.setViewportSize({ width: 375, height: 812 })
  await shot('mobile-failed')
  await page.reload()
  await expect(status).toContainText('실패')
  expect(errors).toEqual([])
})
