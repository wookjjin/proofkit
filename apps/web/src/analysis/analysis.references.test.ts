import { expect, test } from 'vitest'
import { referenceTarget } from './analysis.references'

test('references use one-based local evidence positions only', () => {
  for (const type of ['console', 'step', 'network', 'pageerror']) {
    expect(referenceTarget(type + '-200')).toMatchObject({ type, index: 200 })
  }
  for (const id of ['step-0', 'network-201', 'trace-1', '../console-1', 'https://example.org', 'console-01']) {
    expect(referenceTarget(id)).toBeUndefined()
  }
})
