import { randomUUID } from 'node:crypto'
import { idSchema, isActive, runSchema, type Run, type RunSnapshot } from '@proofkit/contracts'
import { missing } from '../shared/errors.ts'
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
  const run = db.read(runSchema, ...directory(projectId, id), 'run.json')
  if (run.id !== id || run.projectId !== projectId) throw new Error('Invalid run record')
  return run
}
export function listRuns(db: Storage, projectId: string) {
  return db.list('projects', projectId, 'runs')
    .filter(id => idSchema.safeParse(id).success && db.list(...directory(projectId, id)).includes('run.json'))
    .map(id => read(db, projectId, id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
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
