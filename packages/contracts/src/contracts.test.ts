import { test, expect } from 'vitest'
import { randomUUID } from 'node:crypto'
import { createProjectSchema, createScenarioSchema, locatorSchema, stepSchema, runnableSchema } from './index.ts'

const project = { name: 'demo', baseUrl: 'http://localhost:4000' }
const target = { by: 'label', value: '이메일' }
test('project defaults and limits', () => {
  expect(createProjectSchema.parse(project)).toMatchObject({ timeoutMs: 10000, viewport: { width: 1280, height: 720 } })
  for (const invalid of [
    { name: ' ' }, { timeoutMs: 0 }, { viewport: { width: 1, height: -1 } },
    { baseUrl: 'file:///tmp' }, { baseUrl: 'https://user:pass@example.test' },
    { allowedOrigins: ['http://localhost/path'] }, { baseUrl: 'javascript:void(0)' },
  ]) expect(createProjectSchema.safeParse({ ...project, ...invalid }).success).toBe(false)
})

test('six locator formats and eight actions', () => {
  for (const by of ['label', 'placeholder', 'text', 'testId', 'css']) locatorSchema.parse({ by, value: 'sample' })
  locatorSchema.parse({ by: 'role', role: 'heading', value: 'demo' })
  for (const action of ['click', 'check', 'expectVisible']) stepSchema.parse({ action, target })
  for (const action of ['fill', 'selectOption', 'expectText']) stepSchema.parse({ action, target, value: 'demo' })
  stepSchema.parse({ action: 'navigate', url: '/' })
  stepSchema.parse({ action: 'expectUrl', value: '/demo' })
  for (const invalid of [
    { action: 'click', target, extra: 1 }, { action: 'fill', target },
    { action: 'click', target: { by: 'role', value: 'name' } },
    { action: 'click', target: { by: 'unknown', value: 'test' } },
    { action: 'unknown' }, { action: 'navigate', url: 'data:text/plain,hi' },
  ]) expect(stepSchema.safeParse(invalid).success).toBe(false)
})

test('draft, duplicate IDs and run eligibility', () => {
  const step = { id: randomUUID(), action: 'click', target }
  const draft = createScenarioSchema.parse({ title: 'test', steps: [step] })
  expect(createScenarioSchema.safeParse({ ...draft, steps: [step, step] }).success).toBe(false)
  const now = new Date().toISOString()
  const saved = { ...draft, id: randomUUID(), projectId: randomUUID(), revision: 1, createdAt: now, updatedAt: now }
  expect(runnableSchema.safeParse(saved).success).toBe(false)
  runnableSchema.parse({ ...saved, steps: [{ ...step, action: 'expectVisible' }] })
})

test('manual scenarios accept 200 steps and reject 201', () => {
  const steps = Array.from({ length: 200 }, () => ({ action: 'expectUrl', value: '/' }))
  expect(createScenarioSchema.safeParse({ title: 'Boundary', steps }).success).toBe(true)
  expect(createScenarioSchema.safeParse({ title: 'Boundary', steps: [...steps, steps[0]] }).success).toBe(false)
})
