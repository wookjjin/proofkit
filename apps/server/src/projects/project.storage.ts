import { rmdirSync, unlinkSync } from 'node:fs'
import { idSchema, projectSchema, type Project } from '@proofkit/contracts'
import { conflict } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'

export function projectIds(db: Storage) {
  return db.list('projects').map(name => {
    if (!idSchema.safeParse(name).success) throw new Error('Unexpected project entry')
    return name
  })
}

export function getProject(db: Storage, id: string) {
  const project = db.read(projectSchema, 'projects', id, 'project.json')
  if (project.id !== id) throw new Error('Project ID mismatch')
  return project
}

export function saveProject(db: Storage, project: Project) {
  db.write(project, 'projects', project.id, 'project.json')
  return project
}

export function deleteProject(db: Storage, id: string) {
  getProject(db, id)
  const dir = ['projects', id]
  const entries = db.list(...dir)
  if (entries.some(name => !['project.json', 'scenarios'].includes(name))) throw conflict()
  if (entries.includes('scenarios')) {
    if (db.list(...dir, 'scenarios').length) throw conflict()
    rmdirSync(db.path(...dir, 'scenarios'))
  }
  unlinkSync(db.path(...dir, 'project.json'))
  rmdirSync(db.path(...dir))
}
