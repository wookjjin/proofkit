import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from 'vitest'
import { consoleEventSchema, type Run } from '@proofkit/contracts'
import { storage } from '../shared/storage.ts'
import { collect } from './evidence.collector.ts'
import { location, readEvidence } from './evidence.storage.ts'
import { createRedactor, safeUrl } from './evidence.redaction.ts'

const redact = (text: string, values: string[]) => createRedactor(values)(text)

test('remove query, fragment, credentials, input values and sensitive log fields', () => {
  expect(safeUrl('https://user:pass@example.test/a?key=hidden#name')).toBe('https://example.test/a')
  expect(safeUrl('data:text/plain,secret')).toBe('[hidden]')
  for (const field of ['Authorization: Bearer', 'password=', '비밀번호:', 'set-cookie:', 'api_key:']) {
    expect(redact(field + ' private', [])).not.toContain('private')
  }
  expect(redact('sent abc and test@example.com', ['abc'])).not.toMatch(/abc|test@example/)
  expect(redact('x'.repeat(5000), [])).toHaveLength(512)
})

test('legacy runs, bounded records, interrupted collection, missing files and private paths', async () => {
  const root = mkdtempSync(join(tmpdir(), 'proofkit-evidence-'))
  try {
    const db = storage(root)
    const run = { id: crypto.randomUUID(), status: 'failed' } as Run
    expect(readEvidence(db, run).status).toBe('unavailable')
    expect(readEvidence(db, run).issues).toEqual([])
    db.write({}, 'evidence.json')
    expect(readEvidence(db, run).issues).toContain('증거 목록을 읽을 수 없습니다.')
    expect(() => location(db, 'trace', 'scenario.snapshot.json')).toThrow()
    expect(() => location(db, 'screenshot', '../run.json')).toThrow()
    const page = Object.assign(new EventEmitter(), { context: () => ({ tracing: {
      start: async () => { throw new Error("trace unavailable") },
    } }) })
    const recorder = await collect(page as unknown as Page, db, run.id, [])
    recorder.step(crypto.randomUUID())
    for (let i = 0; i < 205; i++) page.emit('console', { type: () => 'warning', text: () => 'Demo' })
    recorder.checkpoint()
    const interrupted = readEvidence(db, run)
    expect(interrupted.status).toBe('partial')
    expect(interrupted.summary.dropped).toBe(5)
    expect(db.read(consoleEventSchema.array(), 'console.json')).toHaveLength(200)
    await recorder.finish(false)
    const result = readEvidence(db, run)
    expect(result.status).toBe('partial')
    expect(result.issues.join(' ')).toMatch(/Trace/)
    rmSync(db.path('console.json'))
    symlinkSync(db.path('network.json'), db.path('console.json'))
    expect(readEvidence(db, run).artifacts.some(a => a.type === 'console')).toBe(false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('redact multiline credentials, encoded input and overlapping test values before truncation', () => {
  expect(redact('info\nAuthorization:\n private', [])).not.toContain('private')
  expect(redact('https://demo.test/users/demo%20person', ['demo person'])).not.toContain('person')
  expect(redact('demo-private', ['demo', 'demo-private'])).not.toContain('private')
  expect(redact('x'.repeat(500) + 'a'.repeat(4096), ['a'.repeat(4096)])).not.toContain('aaa')
})
