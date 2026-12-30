import { randomUUID } from 'node:crypto'
import {
  analysisRecordSchema, analysisResultFor, type AnalysisContext, type AnalysisRecord,
  type AnalysisRequest, type Run,
} from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'
import { storage, type Storage } from '../shared/storage.ts'
import { getRun, runDirectory, verifiedSnapshot } from '../runs/run.storage.ts'
import { analysisContext } from './analysis.context.ts'
import { analysisPreviews } from './analysis.preview.ts'
import { analysisRedactor } from './analysis.redaction.ts'
import { analysisHistory, storeAnalysis } from './analysis.storage.ts'

export type Analyzer = (context: AnalysisContext) => Promise<{
  output: unknown, model: string, usage?: AnalysisRecord['usage']
}>

export function invalidAnalysis() {
  return new Problem(422, 'AI_INVALID_ANALYSIS', '분석 내용이나 근거를 확인할 수 없습니다.')
}

async function analyze(run: Run, context: AnalysisContext, provider: Analyzer, db: Storage, previous?: AnalysisRecord) {
  const snapshot = verifiedSnapshot(storage(runDirectory(db, run)), run)
  const schema = analysisResultFor(context)
  const evidenceRefs = [...context.steps, ...context.diagnostics].map(item => item.ref)
  const { output, model, usage } = await provider(context)
  const parsed = schema.safeParse(output)
  if (!parsed.success) throw invalidAnalysis()
  const result = parsed.data
  const { clean } = analysisRedactor(snapshot)
  result.summary = clean(result.summary, 1000)
  for (const item of [...result.causes, ...result.suggestions]) item.description = clean(item.description, 500)
  result.limitations = result.limitations.map(line => clean(line, 500))
  const time = previous ? Math.max(Date.now(), Date.parse(previous.createdAt) + 1) : Date.now()
  const record = analysisRecordSchema.safeParse({
    id: randomUUID(), runId: run.id, createdAt: new Date(time).toISOString(), model, usage,
    evidenceRefs, includeRequirements: context.requirements !== undefined, result,
  })
  if (!record.success) throw invalidAnalysis()
  await storeAnalysis(db, run, record.data)
  return record.data
}

export function runAnalyses(db: Storage, savePending: (id: string) => boolean, provider?: Analyzer) {
  const active = new Set<string>()
  const load = (id: string) => {
    if (savePending(id)) throw new Problem(503, 'RUN_SAVE_PENDING', '실행 결과를 저장한 후 다시 시도해 주세요.')
    return getRun(db, id)
  }
  const previews = analysisPreviews((id, include) => {
    const run = load(id)
    return analysisContext(storage(runDirectory(db, run)), run, include)
  })
  const history = (id: string) => analysisHistory(db, load(id))
  function latest(id: string) {
    const { items, unreadableCount } = history(id)
    if (!items.length && unreadableCount) {
      throw new Problem(500, 'ANALYSIS_UNREADABLE', '저장된 분석을 읽을 수 없습니다. 원본 파일을 확인하세요.')
    }
    return { record: items.at(0), unreadableCount }
  }
  return {
    history, latest, purge: previews.purge, clear: previews.clear,
    preview(id: string, include: boolean) {
      return previews.issue(id, include, history(id).items.at(0)?.id)
    },
    async submit(id: string, request: AnalysisRequest) {
      const run = load(id)
      if (run.status !== 'failed') throw new Problem(409, 'ANALYSIS_NOT_ELIGIBLE', '실패한 실행만 분석할 수 있습니다.')
      if (active.has(id)) throw new Problem(409, 'ANALYSIS_IN_PROGRESS', '이미 분석 중인 실행입니다.')
      active.add(id)
      try {
        const { record } = latest(id)
        if (record && !request.regenerate) throw new Problem(409, 'ANALYSIS_ALREADY_EXISTS', '저장된 분석을 먼저 확인하세요.')
        if (!record && request.regenerate) throw new Problem(409, 'ANALYSIS_REGENERATION_INVALID', '먼저 최초 분석을 요청하세요.')
        if (!provider) throw new Problem(503, 'AI_NOT_CONFIGURED', '서버의 OpenAI 설정을 확인하세요.')
        const context = previews.consume(id, request.previewId, record?.id)
        return await analyze(run, context, provider, db, record)
      } finally { active.delete(id) }
    },
  }
}
