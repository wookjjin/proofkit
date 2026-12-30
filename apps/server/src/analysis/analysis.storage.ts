import { setTimeout as delay } from 'node:timers/promises'
import { analysisRecordSchema, idSchema, type AnalysisHistory, type AnalysisRecord, type Run } from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'

function directory(run: Run) {
  return ['projects', run.projectId, 'runs', run.id, 'analyses']
}

export function analysisHistory(db: Storage, run: Run): AnalysisHistory {
  const dir = directory(run)
  const items: AnalysisRecord[] = []
  let unreadableCount = 0
  for (const file of db.list(...dir)) {
    if (!file.endsWith('.json')) continue
    try {
      const id = idSchema.parse(file.slice(0, -5))
      const record = db.read(analysisRecordSchema, ...dir, file)
      if (record.id !== id || record.runId !== run.id) throw new Error('Invalid analysis identity')
      items.push(record)
    } catch { unreadableCount++ }
  }
  items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id))
  return { items, unreadableCount }
}

export async function storeAnalysis(db: Storage, run: Run, record: AnalysisRecord) {
  const dir = directory(run)
  for (const wait of [0, 100, 300]) {
    if (wait) await delay(wait)
    try {
      db.write(record, ...dir, record.id + '.json')
      return
    } catch { /* Only retry the local write, never the provider. */ }
  }
  throw new Problem(500, 'ANALYSIS_SAVE_FAILED', '분석 결과를 저장하지 못했습니다. 디스크 공간과 권한을 확인하세요. 모델 요청은 다시 보내지 않았습니다.')
}
