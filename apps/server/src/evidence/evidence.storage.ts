import { lstatSync } from 'node:fs'
import { isActive, evidenceSchema, type Artifact, type Evidence, type Run } from '@proofkit/contracts'
import type { Storage } from '../shared/storage.ts'
import { maxBytes } from '../shared/storage.ts'
import { missing, Problem } from '../shared/errors.ts'

export function emptyEvidence(runId: string): Evidence {
  return { runId, status: 'collecting', artifacts: [], issues: [],
    summary: { consoleWarnings: 0, consoleErrors: 0, pageErrors: 0, failedRequests: 0, httpErrors: 0, dropped: 0 } }
}

export const files = {
  console: 'console.json', pageerror: 'page-errors.json', network: 'network.json', trace: 'trace.zip',
}

export function location(db: Storage, type: Artifact['type'], fileName: string) {
  if (type === 'screenshot') {
    if (!['success.png', 'failure.png'].includes(fileName)) throw missing()
    return { path: db.path('screenshots', fileName), mimeType: 'image/png', limit: 16 * maxBytes }
  }
  if (files[type] !== fileName) throw missing()
  return type === 'trace'
    ? { path: db.path(fileName), mimeType: 'application/zip', limit: 64 * maxBytes }
    : { path: db.path(fileName), mimeType: 'application/json', limit: maxBytes }
}

export function readEvidence(db: Storage, run: Run): Evidence {
  const active = isActive(run)
  let data: Evidence
  try {
    data = db.read(evidenceSchema, 'evidence.json')
    if (data.runId !== run.id) throw new Error('Evidence ID mismatch')
  } catch (error) {
    data = emptyEvidence(run.id)
    if (!active) data.status = 'unavailable'
    if (!(error instanceof Problem && error.status === 404)) data.issues.push('증거 목록을 읽을 수 없습니다.')
    return data
  }
  data.artifacts = data.artifacts.filter(item => {
    try {
      const file = location(db, item.type, item.fileName)
      const stat = lstatSync(file.path)
      if (item.runId === run.id && item.mimeType === file.mimeType && stat.isFile() &&
        stat.size === item.sizeBytes && stat.size <= file.limit) return true
    } catch { /* Invalid or missing file. Never return a link. */ }
    data.issues.push(item.type + ' 파일이 없거나 손상되었습니다.')
    return false
  })
  if (!active) {
    if (data.status === 'collecting') data.issues.push('실행이 끝나기 전에 증거 수집이 중단되었습니다.')
    if (!data.artifacts.length) data.status = 'unavailable'
    else if (data.issues.length) data.status = 'partial'
  }
  return data
}
