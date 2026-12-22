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
import { redact, safeUrl } from './evidence.redaction.ts'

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
