import { scenarioSchema, type Scenario, type ScenarioInput } from '@proofkit/contracts'
import { http } from '../shared/http'

const collection = (id: string) => '/projects/' + encodeURIComponent(id) + '/scenarios'
const detail = (id: string) => '/scenarios/' + encodeURIComponent(id)
const revision = (item: Scenario) => ({ 'If-Match': '"' + item.revision + '"' })

export async function listScenarios(id: string, signal: AbortSignal) {
  return scenarioSchema.array().parse(await http(collection(id), { signal }))
}
export async function getScenario(id: string, signal: AbortSignal) {
  return scenarioSchema.parse(await http(detail(id), { signal }))
}
export async function saveScenario(projectId: string, body: ScenarioInput, original?: Scenario) {
  const result = original
    ? await http(detail(original.id), { method: 'PATCH', headers: revision(original), body })
    : await http(collection(projectId), { method: 'POST', body })
  return scenarioSchema.parse(result)
}
export function deleteScenario(item: Scenario) {
  return http(detail(item.id), { method: 'DELETE', headers: revision(item) })
}
