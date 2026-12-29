import { spawnSync } from 'node:child_process'
import { reviewRequest, reviewedDemo, reviewSteps } from './generation.review.ts'
import { mockResponse } from './generation.fixture.ts'
import { randomUUID } from 'node:crypto'
import { projectSchema } from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'
import { draftFor } from './generation.ts'
import { openAIGenerator } from './generation.openai.ts'

const mock = process.argv.includes('--mock-browser')
const browser = mock || process.argv.includes('--browser')
const generate = mock
  ? openAIGenerator('test-key', 'mock', async () => mockResponse({ title: '로그인 확인', description: '', steps: reviewSteps }))
  : openAIGenerator()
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
    const { draft } = await draftFor(project, reviewRequest, generate)
    console.log(mock ? 'MOCK SDK response' : 'LIVE OpenAI response', 'Validated steps:', draft.steps.length)
    if (browser) {
      const { title, description, steps } = draft
      const approved = reviewedDemo({ title, description, steps })
      const env = { ...process.env, PROOFKIT_REVIEW_DRAFT: JSON.stringify(approved) } as NodeJS.ProcessEnv
      delete env.OPENAI_API_KEY
      delete env.OPENAI_MODEL
      const child = spawnSync('pnpm', ['--dir', 'apps/web', 'exec', 'playwright', 'test',
        '--config=playwright.review.ts', '--workers=1', 'generation-review.spec.ts'], { env, stdio: 'inherit' })
      process.exitCode = child.status ?? 1
    }
  } catch (error) {
    console.error(error instanceof Problem ? error.code : 'Demo review failed. No unapproved steps were executed.')
    process.exitCode = 1
  }
}
