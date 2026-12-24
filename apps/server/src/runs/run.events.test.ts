import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'
import { runEventSchema, type Run } from '@proofkit/contracts'
import { parseLines } from './run.ndjson.ts'
import { replay } from './run.events.ts'

test('NDJSON isolates damaged, oversized and non-contract lines across chunks', () => {
  const received: unknown[] = []
  const feed = parseLines(value => received.push(value))
  const message = { type: 'step.started', stepId: randomUUID() }
  const line = JSON.stringify(message)
  feed('log\n{}\n' + line.slice(0, 5))
  feed(line.slice(5) + '\r\n' + 'x'.repeat(4097))
  feed(line + '\n' + JSON.stringify({ ...message, value: 'secret' }) + '\n' + line + '\n')
  expect(received).toEqual([message, message])
})

test('replay only delivers the missing suffix, falling back to REST for stale or invalid cursors', () => {
  const run = { id: randomUUID(), seq: 260 } as Run
  const events = Array.from({ length: 256 }, (_, index) => runEventSchema.parse({
    seq: index + 5, runId: run.id, timestamp: new Date().toISOString(),
    type: 'step.started', stepId: randomUUID(), payload: {},
  }))
  expect(replay(events, run, 4)).toHaveLength(256)
  expect(replay(events, run, 259)).toEqual(events.slice(-1))
  expect(replay(events, run, 260)).toEqual([])
  for (const cursor of [3, -1, 261, NaN]) expect(replay(events, run, cursor)).toBeNull()
  expect(replay([], run, 259)).toBeNull()
  expect(runEventSchema.safeParse({ ...events[0], payload: { value: 'secret' } }).success).toBe(false)
})
