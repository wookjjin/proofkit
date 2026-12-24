import { test, expect } from 'vitest'
import { createScenarioSchema, type Project, type StepInput } from '@proofkit/contracts'
import { changeAction, changeLocator, move, preview, row, validate } from './scenario.editor'

test('conversion preserves identity but removes unused fields', () => {
  const id = crypto.randomUUID()
  const step: StepInput = { id, action: 'fill', target: { by: 'role', role: 'textbox', value: 'Email' }, value: 'demo' }
  expect(changeAction('click', step)).toEqual({ id, action: 'click', target: step.target })
  expect(changeAction('navigate', step)).toEqual({ id, action: 'navigate', url: '' })
  expect(changeLocator('text')).toEqual({ by: 'text', value: '' })
})
test('moving steps preserves keys and serializes only the step data', () => {
  const first = row({ action: 'navigate', url: '/' })
  const last = row({ action: 'expectUrl', value: '/done' })
  const rows = [first, last]
  expect(first.key).not.toBe(last.key)
  move(rows, 0, -1)
  expect(rows[0]).toBe(first)
  move(rows, 0, 1)
  expect(rows[1]).toBe(first)
  const input = createScenarioSchema.parse({ title: 'Demo', steps: rows.map(r => r.step) })
  expect(input.steps).toEqual([last.step, first.step])
})
test('review masks form values and queries without changing persisted data', () => {
  const input = createScenarioSchema.parse({ title: 'Demo', steps: [
    { action: 'navigate', url: '/?q=private' },
    { action: 'fill', target: { by: 'label', value: 'Email' }, value: 'private' },
  ] })
  expect(preview(input)).not.toContain('private')
  expect(input.steps[1]).toHaveProperty('value', 'private')
})

test('review identifies unsupported roles and chained CSS at their inputs', () => {
  const input = createScenarioSchema.parse({ title: 'Review', steps: [
    { action: 'click', target: { by: 'role', role: 'unknown', value: 'name' } },
    { action: 'click', target: { by: 'css', value: 'div >> button' } },
    { action: 'expectVisible', target: { by: 'role', role: 'button', value: 'name' } },
  ] })
  expect(validate({} as Project, input).map(i => [i.index, i.field])).toEqual([[0, 'target-role'], [1, 'target-value']])
})
