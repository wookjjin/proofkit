import { evidenceSchema } from '@proofkit/contracts'
import { http } from '../shared/http'

export async function getEvidence(id: string, signal: AbortSignal) {
  return evidenceSchema.parse(await http('/runs/' + id + '/evidence', { signal }))
}
