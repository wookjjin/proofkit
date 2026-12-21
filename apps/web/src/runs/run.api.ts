import { acceptedSchema, runSchema } from '@proofkit/contracts'
import { http } from '../shared/http'

export async function startRun(id: string, revision: number) {
  return acceptedSchema.parse(await http('/scenarios/' + encodeURIComponent(id) + '/runs', {
    method: 'POST', headers: { 'If-Match': '"' + revision + '"' },
  }))
}
export async function getRun(id: string, signal: AbortSignal) {
  return runSchema.parse(await http('/runs/' + encodeURIComponent(id), { signal }))
}
