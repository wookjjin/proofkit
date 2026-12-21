import type { FastifyInstance } from 'fastify'
import {
  destinationAllowed, generatedSchema, generationRequestSchema, generationResultSchema,
  paramsSchema, type GenerationRequest, type Project,
} from '@proofkit/contracts'
import { supported } from '../runs/run.locator.ts'
import { getProject } from '../projects/project.storage.ts'
import { Problem } from '../shared/errors.ts'
import type { Storage } from '../shared/storage.ts'

export type Generator = (input: GenerationRequest & { basePath: string }) => Promise<unknown>
export const invalidDraft = () => new Problem(422, 'AI_INVALID_DRAFT', '생성된 단계가 유효하지 않습니다. 경로와 기대 결과를 구체적으로 적어 주세요.')
const sensitive = /sk-[\w-]{12,}|bearer\s+\S+|(?:password|비밀번호|api[_ -]?key|token)\s*[:=]\s*\S+/i

export async function draftFor(project: Project, input: GenerationRequest, generate: Generator) {
  const basePath = new URL(project.baseUrl).pathname
  const payload = { ...input, basePath }
  if (sensitive.test(JSON.stringify(payload))) {
    throw new Problem(400, 'SENSITIVE_INPUT', '비밀번호나 키로 보이는 값을 제거해 주세요.')
  }
  if (input.locatorHints?.some(h => !supported(h.target))) {
    throw new Problem(400, 'INVALID_HINT', '요소의 역할이나 CSS 선택자를 확인해 주세요.')
  }
  const parsed = generatedSchema.safeParse(await generate(payload))
  if (!parsed.success) throw invalidDraft()
  for (const step of parsed.data.steps) {
    if (!destinationAllowed(project, step) || ('target' in step && !supported(step.target))) throw invalidDraft()
    if (step.action === 'fill' && !['<TEST_EMAIL>', '<TEST_PASSWORD>', '<TEST_VALUE>'].includes(step.value)) {
      step.value = '<TEST_VALUE>'
    }
  }
  if (sensitive.test(JSON.stringify(parsed.data))) throw invalidDraft()
  return generationResultSchema.parse({
    draft: { ...parsed.data, requirements: input.requirements },
    warnings: [{ code: 'LOCATOR_REVIEW_REQUIRED', message: 'AI가 실제 페이지를 확인하지 않았습니다. 각 단계의 대상과 기대 결과를 검토해 주세요.' }],
  })
}

export function generationRoutes(app: FastifyInstance, db: Storage, generate?: Generator) {
  let active = false
  app.get('/api/scenarios/generation-status', () => ({ configured: !!generate }))
  app.post('/api/projects/:id/scenarios/generate', async req => {
    const project = getProject(db, paramsSchema.parse(req.params).id)
    const input = generationRequestSchema.parse(req.body)
    if (!generate) throw new Problem(503, 'AI_NOT_CONFIGURED', '서버의 OpenAI 설정을 확인해 주세요.')
    if (active) throw new Problem(409, 'GENERATION_ACTIVE', '생성 중인 요청이 있습니다. 잠시 후 다시 시도해 주세요.')
    active = true
    try {
      return await draftFor(project, input, generate)
    } finally { active = false }
  })
}
