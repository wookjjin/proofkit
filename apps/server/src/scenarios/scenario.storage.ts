import { unlinkSync } from 'node:fs'
import { destinationsAllowed, scenarioSchema, type Scenario, type Project } from '@proofkit/contracts'
import { projectIds } from '../projects/project.storage.ts'
import { missing, Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'

function read(db: Storage, projectId: string, file: string) {
  const item = db.read(scenarioSchema, 'projects', projectId, 'scenarios', file)
  if (item.projectId !== projectId || item.id + '.json' !== file) throw new Error('Scenario ID mismatch')
  return item
}

export function scenarios(db: Storage, projectId: string) {
  return db.list('projects', projectId, 'scenarios')
    .filter(file => file.endsWith('.json')).map(file => read(db, projectId, file))
}

export function findScenario(db: Storage, id: string) {
  const file = id + '.json'
  for (const projectId of projectIds(db)) {
    if (db.list('projects', projectId, 'scenarios').includes(file)) return read(db, projectId, file)
  }
  throw missing()
}

export function saveScenario(db: Storage, project: Project, item: Scenario) {
  if (!destinationsAllowed(project, item)) throw new Problem(400, 'INVALID_ORIGIN', '허용된 주소를 사용해 주세요.')
  db.write(item, 'projects', project.id, 'scenarios', item.id + '.json')
  return item
}

export function deleteScenario(db: Storage, id: string) {
  const item = findScenario(db, id)
  unlinkSync(db.path('projects', item.projectId, 'scenarios', id + '.json'))
}
