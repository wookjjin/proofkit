import { verifiedSnapshot } from '../runs/run.storage.ts'
import { isActive, reportSchema, type Run } from '@proofkit/contracts'
import { createRedactor } from '../evidence/evidence.redaction.ts'
import { readEvidence } from '../evidence/evidence.storage.ts'
import { Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'

export function buildReport(folder: Storage, run: Run, origin: string) {
  if (isActive(run)) throw new Problem(409, 'RUN_ACTIVE', '실행이 끝난 뒤 보고서를 내려받으세요.')
  const { scenario, project } = verifiedSnapshot(folder, run)
  const steps = run.stepResults
  const redact = createRedactor(scenario.steps.flatMap(step =>
    step.action === 'fill' || step.action === 'selectOption' ? [step.value] : []), 4000)
  const clean = (text: string) => redact(text).replace(/(?:https?:\/\/|file:\/\/|[a-z]:[\\/]|\/)[^\s]+/gi, '[경로 생략]')
  const data = readEvidence(folder, run)
  const warnings = ['콘솔·페이지·네트워크 오류만으로 테스트가 실패하지 않습니다.',
    '증거 링크는 로컬 Proofkit에서 열립니다. 공유 전에 민감정보를 확인하세요.']
  if (data.status === 'unavailable') warnings.push('확인할 수 있는 증거가 없습니다.')
  if (data.status === 'partial') warnings.push('일부 증거가 누락되었거나 수집이 중단되었습니다.')
  if (data.summary.dropped) warnings.push('기록 한도를 초과해 일부 진단을 생략했습니다.')
  const { id, status, startedAt, completedAt, durationMs, failureKind, error } = run
  const count = (state: string) => steps.filter(step => step.status === state).length
  const result = reportSchema.safeParse({
    schemaVersion: 1, generatedAt: new Date().toISOString(),
    project: { id: project.id, name: clean(project.name) },
    scenario: { id: scenario.id, title: clean(scenario.title), revision: scenario.revision,
      requirements: scenario.requirements ? clean(scenario.requirements) : undefined },
    run: { id, status, startedAt, completedAt, durationMs, failureKind, error },
    steps, summary: { total: steps.length, passed: count('passed'), failed: count('failed'), skipped: count('skipped') },
    diagnostics: data.status === 'unavailable' ? null : data.summary,
    evidenceStatus: data.status, warnings,
    evidence: data.artifacts.map(item => ({
      id: item.id, type: item.type, sizeBytes: item.sizeBytes, createdAt: item.createdAt,
      href: origin + '/runs/' + id + '#evidence-' + item.id,
    })),
  })
  if (!result.success || (status === 'passed' && count('passed') !== steps.length)) {
    throw new Problem(500, 'RUN_UNREADABLE', '실행 결과를 확인할 수 없습니다.')
  }
  return result.data
}
