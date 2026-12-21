import { randomUUID } from 'node:crypto'
import { projectSchema } from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'
import { draftFor } from './generation.ts'
import { openAIGenerator } from './generation.openai.ts'

const generate = openAIGenerator()
if (!generate) {
  console.log('SKIP: OPENAI_API_KEY and OPENAI_MODEL required')
  process.exitCode = 2
} else {
  const now = new Date().toISOString()
  const baseUrl = 'http://127.0.0.1:3900'
  const project = projectSchema.parse({ id: randomUUID(), createdAt: now, updatedAt: now,
    name: 'Demo', baseUrl, allowedOrigins: [baseUrl], description: '', timeoutMs: 10000,
    viewport: { width: 1280, height: 720 } })
  try {
    const { draft } = await draftFor(project, { requirements: '/login에서 로그인 버튼이 보이는지 확인한다.',
      locatorHints: [{ description: '로그인 버튼', target: { by: 'role', role: 'button', value: '로그인' } }] }, generate)
    console.log('Validated steps:', draft.steps.length)
  } catch (error) {
    console.error(error instanceof Problem ? error.code : 'Generation failed')
    process.exitCode = 1
  }
}
