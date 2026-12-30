import {
  analysisHistorySchema, analysisPreviewSchema, analysisRecordSchema, analysisStatusSchema,
  type AnalysisRequest,
} from '@proofkit/contracts'
import { http } from '../shared/http'

export function analysisApi(runId: string) {
  const path = '/runs/' + encodeURIComponent(runId)
  function sameRun<T extends { runId: string }>(data: T) {
    if (data.runId !== runId) throw new Error('Unexpected run')
    return data
  }
  return {
    async configured() {
      return analysisStatusSchema.parse(await http('/analysis/status')).configured
    },
    async history() {
      const data = analysisHistorySchema.parse(await http(path + '/analyses'))
      data.items.forEach(sameRun)
      return data
    },
    async preview(includeRequirements: boolean, signal: AbortSignal) {
      return sameRun(analysisPreviewSchema.parse(await http(path + '/analysis/preview', {
        query: { includeRequirements }, signal,
      })))
    },
    async submit(body: AnalysisRequest) {
      return sameRun(analysisRecordSchema.parse(await http(path + '/analysis', {
        method: 'POST', body, timeout: 40000, retry: 0,
      })))
    },
  }
}
