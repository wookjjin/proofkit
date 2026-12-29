import { setTimeout as delay } from 'node:timers/promises'
import { supportedLocator, isActive, runSnapshotSchema, runEventSchema, type ReporterMessage, type Run, type RunEvent } from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'
import { readEvidence } from '../evidence/evidence.storage.ts'
import { runEvents } from './run.events.ts'
import { storage, type Storage } from '../shared/storage.ts'
import { getProject } from '../projects/project.storage.ts'
import { findScenario } from '../scenarios/scenario.storage.ts'
import { execute } from './run.runner.ts'
import { finish, queue, runDirectory, storeRun } from './run.storage.ts'

export function coordinator(db: Storage, approved: string[], launch = execute) {
  const events = runEvents()
  let active: Run | undefined
  let controller: AbortController | undefined
  let task: Promise<void> | undefined

  // Keep one unsaved outcome until storage is writable. Never publish a speculative verdict.
  let pending: Run | undefined
  function flush(id?: string) {
    if (!pending || (id && pending.id !== id)) return
    try { storeRun(db, pending) }
    catch {
      throw new Problem(503, 'RUN_SAVE_PENDING', '실행은 종료됐지만 결과를 저장하지 못했습니다. 서버를 유지하고 저장 공간과 권한을 확인한 뒤 다시 시도해 주세요.')
    }
    pending = undefined
  }

  async function start(run: Run, deadline: number, signal: AbortSignal) {
    const directory = runDirectory(db, run)
    const files = storage(directory)
    const saved = new Map<string, string>()
    function publish(change: Omit<RunEvent, 'seq' | 'runId' | 'timestamp'> & { stepId?: string }) {
      const event = runEventSchema.parse({ ...change, seq: (run.seq ?? 0) + 1,
        timestamp: new Date().toISOString(), runId: run.id })
      storeRun(db, { ...run, seq: event.seq })
      run.seq = event.seq
      events.publish(event)
    }
    function receive(message: ReporterMessage) {
      if (message.type === 'checkpoint') {
        for (const { id, type, createdAt } of readEvidence(files, run).artifacts) {
          if (saved.get(id) === createdAt) continue
          saved.set(id, createdAt)
          publish({ type: 'evidence.saved', payload: { id, type } })
        }
        return
      }
      const step = run.stepResults.find(item => item.status !== 'passed')
      if (!step || step.stepId !== message.stepId) return
      const { type, stepId } = message
      if (type === 'step.started') {
        if (step.status !== 'pending') return
        step.status = 'running'
        publish({ type, stepId, payload: {} })
      } else if (step.status === 'running') {
        step.status = type === 'step.failed' ? 'failed' : 'passed'
        step.durationMs = message.durationMs
        if (type === 'step.failed') step.error = message.error
        publish({ type, stepId, payload: { durationMs: message.durationMs, ...(step.error && { error: step.error }) } })
      }
    }
    try {
      run.status = 'running'
      run.startedAt = new Date().toISOString()
      publish({ type: 'run.started', payload: { total: run.stepResults.length } })
      run.error = await launch(run, directory, deadline, signal, receive)
      run.status = run.error ? 'failed' : 'passed'
      if (run.error) {
        run.failureKind = run.error === 'INTERRUPTED' ? 'interrupted'
          : ['RUNNER_ERROR', 'RUN_TIMEOUT'].includes(run.error) ? 'infrastructure' : 'assertion'
      }
    } catch {
      run.status = 'failed'
      run.error = 'RUNNER_ERROR'
      run.failureKind = 'infrastructure'
    }
    finish(run)
    for (const wait of [0, 100, 300]) {
      if (wait) await delay(wait)
      try {
        publish({ type: 'run.completed', payload: { status: run.status === 'passed' ? 'passed' : 'failed',
          durationMs: run.durationMs!, failureKind: run.failureKind } })
        active = undefined
        return
      } catch { /* Retry the same sequence number. */ }
    }
    pending = { ...run, seq: (run.seq ?? 0) + 1 }
    active = undefined
    console.error('실행 결과 저장 보류', run.id)
    events.resync()
  }

  return {
    events,
    flush,
    savePending: (id: string) => pending?.id === id,
    flushProject(id: string) { if (pending?.projectId === id) flush() },
    blocks: (id: string) => active?.scenarioId === id && isActive(active),
    close() {
      controller?.abort()
      return task
    },
    submit(id: string, revision?: string) {
      flush()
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
      if (scenario.steps.some(s => 'target' in s && !supportedLocator(s.target))) {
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
