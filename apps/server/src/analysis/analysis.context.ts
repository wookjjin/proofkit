import {
  analysisContextSchema, analysisLimits, analysisMethod, analysisResource, consoleEventSchema,
  networkEventSchema, supportedLocator, z, type AnalysisContext, type AnalysisDiagnostic,
  type AnalysisPreview, type Run,
} from '@proofkit/contracts'
import { readEvidence } from '../evidence/evidence.storage.ts'
import { verifiedSnapshot } from '../runs/run.storage.ts'
import { Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'
import { analysisRedactor } from './analysis.redaction.ts'

type PreviewData = Pick<AnalysisPreview, 'payload' | 'summary' | 'excluded' | 'warnings'>
const channels = ['pageerror', 'console', 'network'] as const
const priority = { pageerror: 0, error: 1, httpError: 2, requestFailed: 2, warning: 3 }
const logs = z.array(consoleEventSchema).max(200)
const requests = z.array(networkEventSchema).max(200)
const size = (data: unknown) => Buffer.byteLength(JSON.stringify(data))

export function analysisContext(folder: Storage, run: Run, includeRequirements: boolean): PreviewData {
  if (run.status !== 'failed') throw new Problem(409, 'ANALYSIS_NOT_ELIGIBLE', '실패한 실행만 분석할 수 있습니다.')
  const invalid = () => new Problem(500, 'RUN_UNREADABLE', '실패 기록을 확인할 수 없습니다.')
  if (!run.completedAt || !run.failureKind || !run.error || run.durationMs === null) throw invalid()
  const snapshot = verifiedSnapshot(folder, run)
  const { scenario } = snapshot
  const redactor = analysisRedactor(snapshot)
  const evidence = readEvidence(folder, run)
  const results = run.stepResults
  const failed = results.findIndex(s => s.status === 'failed')
  if (results.some(s => s.status === 'pending' || s.status === 'running') ||
      results.filter(s => s.status === 'failed').length > 1) throw invalid()
  const anchor = failed === -1 ? Math.max(0, results.findLastIndex(s => s.status === 'passed')) : failed
  const start = Math.max(0, Math.min(anchor - 10, results.length - analysisLimits.steps))
  const refs = new Map<string, string>()
  let truncated = false
  function clean(text: string, limit: number) {
    if (text.length > limit) truncated = true
    return redactor.clean(text, limit)
  }
  const steps = results.slice(start, start + analysisLimits.steps).map((step, offset) => {
    const index = start + offset + 1
    const source = scenario.steps[index - 1]
    const ref = 'step-' + index
    refs.set(step.stepId, ref)
    const target = 'target' in source && supportedLocator(source.target) ? source.target : undefined
    const locator = target && { by: target.by, value: clean(target.value, 200),
      ...(target.by === 'role' ? { role: target.role } : {}) }
    return { index, ref, action: step.action, status: step.status, error: step.error, durationMs: step.durationMs, locator }
  })
  const failedRef = failed < 0 ? undefined : 'step-' + (failed + 1)
  const unique = new Map<string, AnalysisDiagnostic>()
  let damaged = false
  let omitted = evidence.summary.dropped
  for (const channel of channels) {
    const files = evidence.artifacts.filter(file => file.type === channel)
    if (files.length !== 1) { damaged = true; continue }
    try {
      const file = files[0].fileName
      const entries = channel === 'network' ? folder.read(requests, file) : folder.read(logs, file)
      for (const [i, entry] of entries.entries()) {
        const stepRef = entry.stepId ? refs.get(entry.stepId) : undefined
        if (entry.stepId && !stepRef) {
          if (!results.some(s => s.stepId === entry.stepId)) damaged = true
          omitted++
          continue
        }
        const ref = channel + '-' + (i + 1)
        let item: AnalysisDiagnostic
        if ('level' in entry) {
          if ((entry.level === 'pageerror') !== (channel === 'pageerror')) {
            damaged = true
            omitted++
            continue
          }
          item = { ref, stepRef, type: entry.level, message: clean(entry.message, 500), count: 1 }
        } else {
          const method = analysisMethod.catch('OTHER').parse(entry.method)
          const resourceType = analysisResource.catch('other').parse(entry.resourceType)
          const base = { ref, stepRef, method, resourceType, count: 1 }
          item = entry.type === 'httpError' ? { ...base, type: entry.type, status: entry.status }
            : { ...base, type: entry.type }
        }
        const key = JSON.stringify({ ...item, ref: undefined })
        const existing = unique.get(key)
        if (existing) existing.count++
        else unique.set(key, item)
      }
    } catch { damaged = true }
  }
  const candidates = [...unique.values()].sort((a, b) =>
    (failedRef ? Number(b.stepRef === failedRef) - Number(a.stepRef === failedRef) : 0) ||
    priority[a.type] - priority[b.type])
  const requirements = includeRequirements && scenario.requirements ? clean(scenario.requirements, 1000) : undefined
  const diagnostics: AnalysisDiagnostic[] = []
  const data = {
    schemaVersion: 1, failureKind: run.failureKind, error: run.error, durationMs: run.durationMs,
    failedStep: failed < 0 ? null : failed + 1, steps, diagnostics, requirements,
    evidenceStatus: damaged && evidence.status === 'complete' ? 'partial' : evidence.status,
  }
  // A failed-step diagnostic takes precedence over locators on surrounding steps.
  const distance = (index: number) => Math.abs(index - anchor - 1)
  const optional = steps.filter(step => step.locator && step.ref !== failedRef)
    .sort((a, b) => distance(a.index) - distance(b.index))
  function fit() {
    while (size(data) > analysisLimits.bytes && optional.length) {
      optional.pop()!.locator = undefined
      truncated = true
    }
  }
  fit()
  const used = { console: 0, network: 0, pageerror: 0 }
  for (const item of candidates) {
    const channel = item.type === 'pageerror' ? 'pageerror' : 'message' in item ? 'console' : 'network'
    if (used[channel] >= analysisLimits[channel]) { omitted += item.count; continue }
    diagnostics.push(item)
    if (failedRef && item.stepRef === failedRef) fit()
    if (size(data) > analysisLimits.bytes) { diagnostics.pop(); omitted += item.count }
    else used[channel]++
  }
  const result = analysisContextSchema.safeParse(data)
  if (!result.success) throw invalid()
  const payload: AnalysisContext = result.data
  const excluded: AnalysisPreview['excluded'] = ['inputValues','expectedValues','urls','screenshots','trace']
  if (!requirements) excluded.push('requirements')
  const warnings = ['전송 전에 민감정보가 남아 있는지 확인하세요.']
  if (payload.evidenceStatus !== 'complete') warnings.push('일부 증거가 없거나 손상되었습니다.')
  if (truncated || omitted || steps.length < results.length) warnings.push('길이 또는 수집 범위에 따라 일부 기록을 생략했습니다.')
  return { payload, excluded, warnings, summary: { redactedCount: redactor.count(), omittedSteps: results.length - steps.length,
    omittedDiagnostics: omitted, payloadBytes: size(payload) } }
}
