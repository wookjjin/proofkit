import { randomUUID } from 'node:crypto'
import { chmodSync, mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import type { Page, Request } from '@playwright/test'
import { consoleEventSchema, networkEventSchema, type EvidenceType, type StepInput, type z } from '@proofkit/contracts'
import type { Storage } from '../shared/storage.ts'
import { emptyEvidence, files, location } from './evidence.storage.ts'
import { createRedactor, safeUrl } from './evidence.redaction.ts'

const now = () => new Date().toISOString()
type Log = z.infer<typeof consoleEventSchema> | z.infer<typeof networkEventSchema>
type Channel = 'console' | 'pageerror' | 'network'

export async function collect(page: Page, db: Storage, runId: string, steps: StepInput[], onSaved?: () => void) {
  const data = emptyEvidence(runId)
  const values = steps.flatMap(s => s.action === 'fill' || s.action === 'selectOption' ? [s.value] : [])
  const redact = createRedactor(values)
  const logs: Record<Channel, Log[]> = { console: [], pageerror: [], network: [] }
  const dirty = new Set<Channel>(['console', 'pageerror', 'network'])
  let stepId: string | undefined
  let tracing = false
  let closed = false
  function issue(message: string) {
    if (!data.issues.includes(message)) data.issues.push(message)
  }
  function register(type: EvidenceType, fileName: string, sizeBytes: number) {
    const { mimeType } = location(db, type, fileName)
    const id = data.artifacts.find(a => a.type === type)?.id ?? randomUUID()
    const single = type === 'screenshot' || type === 'trace'
    data.artifacts = data.artifacts.filter(a => a.type !== type)
    data.artifacts.push({ id, runId, type, fileName, sizeBytes, mimeType, createdAt: now(),
      stepId: single ? stepId : undefined })
  }
  function save(final = false) {
    for (const channel of dirty) {
      try {
        const name = files[channel]
        db.write(logs[channel], name)
        register(channel, name, statSync(db.path(name)).size)
        dirty.delete(channel)
      } catch { issue(channel + ' 기록을 저장하지 못했습니다.') }
    }
    if (final) data.status = data.issues.length ? 'partial' : 'complete'
    try {
      db.write(data, 'evidence.json')
      onSaved?.()
    } catch { issue('증거 목록 저장에 실패했습니다.') }
  }
  function add(channel: Channel, entry: Log) {
    if (logs[channel].length >= 200) {
      data.summary.dropped++
      issue('기록 한도를 넘어 일부 진단을 생략했습니다.')
      return
    }
    logs[channel].push(entry)
    dirty.add(channel)
  }
  const stamp = () => ({ timestamp: now(), stepId })
  const requestInfo = (req: Request) => ({
    ...stamp(), method: req.method().slice(0, 32), resourceType: req.resourceType(),
    url: redact(safeUrl(req.url())),
  })
  page.on('console', msg => {
    if (closed) return
    const level = msg.type()
    if (level !== 'warning' && level !== 'error') return
    if (level === 'warning') data.summary.consoleWarnings++
    else data.summary.consoleErrors++
    add('console', { ...stamp(), level, message: redact(msg.text()) })
  })
  page.on('pageerror', error => {
    if (closed) return
    data.summary.pageErrors++
    add('pageerror', { ...stamp(), level: 'pageerror', message: redact(error.message) })
  })
  page.on('requestfailed', req => {
    if (closed) return
    data.summary.failedRequests++
    add('network', { ...requestInfo(req), type: 'requestFailed', message: redact(req.failure()?.errorText ?? '') })
  })
  page.on('response', res => {
    if (closed) return
    if (res.status() < 400 || res.status() > 599) return
    data.summary.httpErrors++
    add('network', { ...requestInfo(res.request()), type: 'httpError', status: res.status() })
  })
  const trace = page.context().tracing
  try {
    await trace.start({ screenshots: false, snapshots: false, sources: false })
    tracing = true
  } catch { issue('Trace 기록을 시작하지 못했습니다.') }
  save()
  return {
    step(id: string) { stepId = id },
    checkpoint() { if (dirty.size) save() },
    async finish(passed: boolean) {
      closed = true
      save()
      try {
        const name = passed ? 'success.png' : 'failure.png'
        const file = location(db, 'screenshot', name)
        const png = await page.screenshot({ fullPage: true, timeout: 3000,
          mask: [page.locator('input, textarea, [contenteditable=true]')] })
        if (!png.length || png.length > file.limit) throw new Error()
        mkdirSync(db.path('screenshots'), { recursive: true, mode: 0o700 })
        mkdirSync(db.path('playwright'), { recursive: true, mode: 0o700 })
        const tmp = db.path('playwright', randomUUID() + '.tmp')
        writeFileSync(tmp, png, { flag: 'wx', mode: 0o600 })
        renameSync(tmp, file.path)
        register('screenshot', name, png.length)
      } catch { issue('화면을 저장하지 못했습니다.') }
      save()
      if (tracing) {
        try {
          if (passed) await trace.stop()
          else {
            const file = location(db, 'trace', files.trace)
            const path = db.path('playwright', randomUUID() + '.zip')
            await trace.stop({ path })
            const size = statSync(path).size
            if (!size || size > file.limit) throw new Error()
            chmodSync(path, 0o600)
            renameSync(path, file.path)
            register('trace', files.trace, size)
          }
        } catch { issue('Trace 기록을 완료하지 못했습니다.') }
      }
      save(true)
    },
  }
}
