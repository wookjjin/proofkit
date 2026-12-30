import { randomUUID } from 'node:crypto'
import { analysisPreviewSchema, type AnalysisPreview } from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'

type Content = Pick<AnalysisPreview, 'payload' | 'summary' | 'excluded' | 'warnings'>
export function analysisPreviews(read: (runId: string, includeRequirements: boolean) => Content,
  now: () => number = Date.now) {
  const records = new Map<string, { runId: string, expires: number, includeRequirements: boolean, latestId?: string, json: string }>()
  function purge() {
    const time = now()
    for (const [id, record] of records) if (record.expires <= time) records.delete(id)
  }
  return {
    purge,
    clear: () => records.clear(),
    issue(runId: string, includeRequirements: boolean, latestId?: string) {
      const content = read(runId, includeRequirements)
      const previewId = randomUUID()
      const expires = now() + 300000
      const preview = analysisPreviewSchema.parse({
        ...content, previewId, runId, options: { includeRequirements }, expiresAt: new Date(expires).toISOString(),
      })
      purge()
      if (records.size >= 100) records.delete(records.keys().next().value!)
      records.set(previewId, { runId, expires, includeRequirements, latestId, json: JSON.stringify(preview.payload) })
      return preview
    },
    consume(runId: string, previewId: string, latestId?: string) {
      const record = records.get(previewId)
      if (!record || record.runId !== runId) {
        throw new Problem(409, 'ANALYSIS_PREVIEW_INVALID', '전송 내용을 다시 확인해 주세요.')
      }
      // Remove synchronously before re-reading or making any future provider request.
      records.delete(previewId)
      if (record.expires <= now()) throw new Problem(409, 'ANALYSIS_PREVIEW_EXPIRED', '미리보기가 만료되었습니다.')
      const { payload } = read(runId, record.includeRequirements)
      if (latestId !== record.latestId || JSON.stringify(payload) !== record.json) {
        throw new Problem(409, 'ANALYSIS_PREVIEW_CHANGED', '전송 내용이 변경되었습니다. 다시 확인해 주세요.')
      }
      return payload
    },
  }
}
