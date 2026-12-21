import { checkSchema, projectSchema, type ProjectInput } from '@proofkit/contracts'
import { http } from '../shared/http'

const path = (id: string) => '/projects/' + encodeURIComponent(id)

export async function listProjects(signal: AbortSignal) {
  return projectSchema.array().parse(await http('/projects', { signal }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
export async function getProject(id: string, signal: AbortSignal) {
  return projectSchema.parse(await http(path(id), { signal }))
}
export async function saveProject(id: string, body: ProjectInput) {
  return projectSchema.parse(await http(id ? path(id) : '/projects', { method: id ? 'PATCH' : 'POST', body }))
}
export function deleteProject(id: string) {
  return http(path(id), { method: 'DELETE' })
}
export async function checkProject(id: string, signal: AbortSignal) {
  return checkSchema.parse(await http(path(id) + '/check', { method: 'POST', signal }))
}
