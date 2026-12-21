import { isActive, runSnapshotSchema, type Run } from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'
import { getProject } from '../projects/project.storage.ts'
import { findScenario } from '../scenarios/scenario.storage.ts'
import { supported } from './run.locator.ts'
import { execute } from './run.runner.ts'
import { finish, queue, runDirectory, storeRun } from './run.storage.ts'

export function coordinator(db: Storage, approved: string[], launch = execute) {
  let active: Run | undefined
  let controller: AbortController | undefined
  let task: Promise<void> | undefined

  async function start(run: Run, deadline: number, signal: AbortSignal) {
    try {
      run.status = 'running'
      run.startedAt = new Date().toISOString()
      storeRun(db, run)
      run.error = await launch(run, runDirectory(db, run), deadline, signal)
      run.status = run.error ? 'failed' : 'passed'
      if (run.error) {
        run.failureKind = run.error === 'INTERRUPTED' ? 'interrupted'
          : ['RUNNER_ERROR', 'RUN_TIMEOUT'].includes(run.error) ? 'infrastructure' : 'assertion'
      }
    } catch {
      run.status = 'failed'
      run.error = 'RUNNER_ERROR'
      run.failureKind = 'infrastructure'
    } finally {
      finish(run)
      try { storeRun(db, run) } finally { active = undefined }
    }
  }

  return {
    blocks: (id: string) => active?.scenarioId === id && isActive(active),
    close() {
      controller?.abort()
      return task
    },
    submit(id: string, revision?: string) {
      if (active) throw new Problem(409, 'RUN_ACTIVE', '다른 실행이 끝난 뒤 다시 시도해 주세요.')
      const scenario = findScenario(db, id)
      if (revision !== '"' + scenario.revision + '"') {
        throw new Problem(412, 'REVISION_CONFLICT', '최신 시나리오를 확인한 뒤 실행해 주세요.')
      }
      const project = getProject(db, scenario.projectId)
      if (!project.allowedOrigins.every(origin => approved.includes(origin))) {
        throw new Problem(403, 'RUN_DISABLED', '서버의 PROOFKIT_RUN_ORIGINS에 프로젝트의 허용 Origin을 등록해 주세요.')
      }
      const snapshot = runSnapshotSchema.parse({ scenario, project })
      if (scenario.steps.some(s => 'target' in s && !supported(s.target))) {
        throw new Problem(400, 'INVALID_LOCATOR', '역할 또는 CSS 선택자를 확인하세요.')
      }
      const run = queue(db, snapshot)
      active = run
      controller = new AbortController()
      const deadline = Math.min(300000, 15000 + project.timeoutMs * scenario.steps.length)
      task = start(run, deadline, controller.signal)
      task.catch(() => console.error('실행 결과를 저장하지 못했습니다.', run.id))
      return { id: run.id, status: 'queued' as const }
    },
  }
}
