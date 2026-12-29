import { isDeepStrictEqual } from 'node:util'
import { generatedSchema, type GenerationRequest } from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'
import type { Generator } from './generation.ts'

// Only the disposable demo's pre-reviewed, read-only actions may reach Chromium.
export const reviewRequest = {
  requirements: '/login으로 이동한 다음 역할이 button이고 이름이 로그인인 버튼의 표시 여부를 expectVisible로 검증한다. 이 두 단계만 작성한다.',
  locatorHints: [{ description: '로그인 버튼', target: { by: 'role', role: 'button', value: '로그인' } }],
} satisfies GenerationRequest
export const reviewSteps = [
  { action: 'navigate', url: '/login' },
  { action: 'expectVisible', target: reviewRequest.locatorHints[0].target },
]

export function reviewedDemo(value: unknown) {
  const draft = generatedSchema.parse(value)
  if (!isDeepStrictEqual(draft.steps, reviewSteps)) throw new Error('Unexpected demo actions')
  return draft
}

export function replayDemo(): Generator {
  const draft = reviewedDemo(JSON.parse(process.env.PROOFKIT_REVIEW_DRAFT ?? 'null'))
  return async input => {
    if (!isDeepStrictEqual(input, { ...reviewRequest, basePath: '/' })) {
      throw new Problem(400, 'INVALID_REQUEST', '데모 검증 요청과 일치하지 않습니다.')
    }
    return draft
  }
}
