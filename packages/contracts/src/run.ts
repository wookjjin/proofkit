import { z } from 'zod'
import { idSchema, projectSchema, title } from './project.ts'
import { destinationsAllowed, runnableSchema, stepLimit, stepSchema } from './scenario.ts'

const action = z.union(stepSchema.options.map(option => option.shape.action))
export const runSnapshotSchema = z.strictObject({
  project: projectSchema,
  scenario: runnableSchema,
}).refine(({ project, scenario }) =>
  project.id === scenario.projectId && destinationsAllowed(project, scenario))
export type RunSnapshot = z.infer<typeof runSnapshotSchema>

export const runMessages = {
  STEP_TIMEOUT: '제한 시간 안에 동작을 완료하지 못했습니다.',
  AMBIGUOUS: '대상이 여러 개입니다. 하나만 일치하도록 수정하세요.',
  NOT_VISIBLE: '대상 요소가 표시되지 않았습니다.',
  TEXT_MISMATCH: '화면의 텍스트가 예상과 다릅니다.',
  URL_MISMATCH: '페이지 주소가 예상과 다릅니다.',
  BLOCKED: '허용하지 않은 페이지 이동 또는 리소스 요청입니다.',
  ACTION_FAILED: '대상과 입력값을 확인하세요.',
  NAVIGATION_FAILED: '페이지를 열 수 없습니다.',
  RUN_TIMEOUT: '전체 실행 제한 시간을 초과했습니다.',
  RUNNER_ERROR: '브라우저 또는 실행 프로세스를 확인하세요.',
  INTERRUPTED: '서버가 종료되어 실행이 중단되었습니다.',
} as const
export const runCode = z.enum(Object.keys(runMessages) as (keyof typeof runMessages)[])
export type RunCode = z.infer<typeof runCode>
const ms = z.int().nonnegative()
export const stepResultSchema = z.strictObject({
  stepId: idSchema, action, status: z.enum(['pending', 'running', 'passed', 'failed', 'skipped']),
  durationMs: ms.optional(), error: runCode.optional(),
})
export const resultsSchema = z.array(stepResultSchema).min(1).max(stepLimit)
export type StepResult = z.infer<typeof stepResultSchema>
export const acceptedSchema = z.strictObject({ id: idSchema, status: z.literal('queued') })
export const runSchema = z.strictObject({
  id: idSchema, projectId: idSchema, scenarioId: idSchema, scenarioTitle: title,
  seq: z.int().nonnegative().optional(),
  scenarioRevision: z.int().positive(),
  status: z.enum(['queued', 'running', 'passed', 'failed', 'cancelled']),
  createdAt: z.iso.datetime(), startedAt: z.iso.datetime().nullable(),
  completedAt: z.iso.datetime().nullable(), durationMs: ms.nullable(),
  failureKind: z.enum(['assertion', 'infrastructure', 'interrupted']).optional(),
  error: runCode.optional(), stepResults: resultsSchema,
})
export type Run = z.infer<typeof runSchema>
export function isActive(run: Run) {
  return run.status === 'queued' || run.status === 'running'
}
