import { test, expect } from '@playwright/test'
import { generationResultSchema, scenarioSchema, runSchema } from '@proofkit/contracts'

test('review the same approved demo draft before saving and explicitly running it', async ({ page, request, baseURL }) => {
  const baseUrl = 'http://127.0.0.1:' + (Number(new URL(baseURL!).port) + 2100)
  const { id } = await (await request.post('/api/projects', { data: { name: 'Review Demo', baseUrl } })).json()
  const path = '/projects/' + id
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const requirements = '/login으로 이동한 다음 역할이 button이고 이름이 로그인인 버튼의 표시 여부를 expectVisible로 검증한다. 이 두 단계만 작성한다.'
  await page.goto(path + '/scenarios/generate')
  await page.locator('#requirements').fill(requirements)
  await button('요소 힌트 추가 (선택)').click()
  await page.getByLabel('요소 설명').fill('로그인 버튼')
  await page.locator('[id$=target-role]').fill('button')
  await page.locator('[id$=target-value]').fill('로그인')
  const result = page.waitForResponse(r => r.url().endsWith('/scenarios/generate'))
  await button('초안 생성').click()
  const { draft } = generationResultSchema.parse(await (await result).json())
  expect(draft.steps).toEqual([{ action: 'navigate', url: '/login' },
    { action: 'expectVisible', target: { by: 'role', role: 'button', value: '로그인' } }])
  await expect(page.locator('#title')).toHaveValue(draft.title)
  expect(await (await request.get('/api' + path + '/scenarios')).json()).toEqual([])
  const title = '검토 완료 · 로그인 버튼 표시'
  await page.locator('#title').fill(title)
  await button('검토 및 저장').click()
  await expect(page.locator('.review')).toContainText(requirements)
  await expect(page.locator('.review')).toContainText('expectVisible')
  await button('저장').click()
  await expect(button('실행')).toBeEnabled()
  await page.reload()
  await expect(page.locator('h1')).toHaveText(title)
  const saved = scenarioSchema.parse(await (await request.get('/api/scenarios/' + page.url().split('/').pop())).json())
  expect(saved.requirements).toBe(requirements)
  expect(saved.steps).toEqual(draft.steps.map(step => ({ ...step, id: expect.any(String) })))
  expect(await (await request.get('/api' + path + '/runs')).json()).toEqual([])
  await button('실행').click()
  await expect(page.getByRole('status')).toContainText('성공', { timeout: 15000 })
  const run = runSchema.parse(await (await request.get('/api' + new URL(page.url()).pathname)).json())
  expect(run.scenarioId).toBe(saved.id)
  expect(run.scenarioRevision).toBe(saved.revision)
  expect(run.stepResults.map(step => step.status)).toEqual(['passed', 'passed'])
})
