import { randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'
import { runEventSchema, type Run } from '@proofkit/contracts'
import { parseLines } from './run.ndjson.ts'
import { EventEmitter } from 'node:events'
import type { ServerResponse } from 'node:http'
import { replay, runEvents } from './run.events.ts'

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

test('overflow requests a snapshot and disconnected subscribers stop receiving events', () => {
  const events = runEvents()
  const run = { id: randomUUID(), seq: 257, status: 'running' } as Run
  const publish = (seq: number) => events.publish({
    type: 'step.started', runId: run.id, timestamp: new Date().toISOString(), seq, stepId: randomUUID(), payload: {},
  })
  for (let i = 1; i <= 257; i++) publish(i)
  const lines: string[] = []
  const response = Object.assign(new EventEmitter(), {
    writeHead() {}, write(line: string) { lines.push(line); return true },
  })
  events.connect(run, 0, response as unknown as ServerResponse)
  response.emit('close')
  publish(258)
  expect(lines).toEqual(['retry: 1000\n\n', 'event: sync\ndata: {}\n\n'])
})
