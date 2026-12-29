import { randomUUID } from 'node:crypto'
import { idSchema, isActive, runSchema, runSnapshotSchema, type Run, type RunSnapshot } from '@proofkit/contracts'
import { missing, Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'
import { projectIds } from '../projects/project.storage.ts'

const directory = (projectId: string, id: string) => ['projects', projectId, 'runs', id]
export function runDirectory(db: Storage, run: Run) {
  return db.path(...directory(run.projectId, run.id))
}
export function storeRun(db: Storage, run: Run) {
  db.write(runSchema.parse(run), ...directory(run.projectId, run.id), 'run.json')
}
export function queue(db: Storage, snapshot: RunSnapshot): Run {
  const { scenario } = snapshot
  const run: Run = {
    id: randomUUID(), projectId: scenario.projectId, scenarioId: scenario.id,
    scenarioTitle: scenario.title, scenarioRevision: scenario.revision,
    status: 'queued', createdAt: new Date().toISOString(), startedAt: null,
    completedAt: null, durationMs: null,
    stepResults: scenario.steps.map(({ id, action }) => ({ stepId: id, action, status: 'pending' })),
  }
  db.write(snapshot, ...directory(run.projectId, run.id), 'scenario.snapshot.json')
  storeRun(db, run)
  return run
}

function read(db: Storage, projectId: string, id: string) {
  try {
    const run = db.read(runSchema, ...directory(projectId, id), 'run.json')
    if (run.id !== id || run.projectId !== projectId) throw new Error('Invalid run record')
    return run
  } catch {
    throw new Problem(500, 'RUN_UNREADABLE', '실행 기록을 읽을 수 없습니다. 원본 파일과 저장소 권한을 확인해 주세요.')
  }
}
export function listRuns(db: Storage, projectId: string, unreadable = (id: string) => console.warn('실행 기록 읽기 실패', id)) {
  const records: Run[] = []
  for (const id of db.list('projects', projectId, 'runs')) {
    if (!idSchema.safeParse(id).success) continue
    try { records.push(read(db, projectId, id)) }
    catch { unreadable(id) }
  }
  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
export function getRun(db: Storage, id: string) {
  for (const projectId of projectIds(db)) {
    if (db.list('projects', projectId, 'runs').includes(id)) return read(db, projectId, id)
  }
  throw missing()
}
export function finish(run: Run) {
  run.completedAt = new Date().toISOString()
  run.durationMs = Math.max(0, Date.parse(run.completedAt) - Date.parse(run.startedAt ?? run.createdAt))
  for (const step of run.stepResults) {
    if (step.status === 'pending') step.status = 'skipped'
    if (step.status === 'running') {
      step.status = 'failed'
      step.error = run.error
    }
  }
}
export function recover(db: Storage) {
  for (const project of projectIds(db)) {
    for (const run of listRuns(db, project)) {
      if (!isActive(run)) continue
      run.status = 'failed'
      run.failureKind = 'interrupted'
      run.error = 'INTERRUPTED'
      finish(run)
      storeRun(db, run)
    }
  }
}

export function verifiedSnapshot(folder: Storage, run: Run) {
  const snapshot = (() => {
    try { return folder.read(runSnapshotSchema, 'scenario.snapshot.json') }
    catch { throw new Problem(500, 'SNAPSHOT_UNREADABLE', '실행 당시 시나리오를 읽을 수 없습니다.') }
  })()
  const { scenario, project } = snapshot
  const steps = run.stepResults
  if (project.id !== run.projectId || scenario.id !== run.scenarioId || scenario.revision !== run.scenarioRevision ||
      scenario.steps.length !== steps.length || steps.some((s, i) =>
        s.stepId !== scenario.steps[i].id || s.action !== scenario.steps[i].action)) {
    throw new Problem(500, 'SNAPSHOT_MISMATCH', '실행 기록과 시나리오 사본이 일치하지 않습니다.')
  }
  return snapshot
}
