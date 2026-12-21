import { scenarioSchema } from '@proofkit/contracts'
import { http } from '../shared/http'

export async function listScenarios(id: string, signal: AbortSignal) {
  return scenarioSchema.array().parse(await http('/projects/' + encodeURIComponent(id) + '/scenarios', { signal }))
}
