import type { FastifyInstance } from 'fastify'
import { z, type ApiError } from '@proofkit/contracts'

export class Problem extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}
export const missing = () => new Problem(404, 'NOT_FOUND', '데이터를 찾을 수 없습니다.')
export const conflict = () => new Problem(409, 'CONFLICT', '연결된 데이터를 먼저 확인해 주세요.')

export function registerErrors(app: FastifyInstance) {
  app.setNotFoundHandler(() => { throw missing() })
  app.setErrorHandler((error, _, reply) => {
    let status = 500
    let body: ApiError = { code: 'STORAGE_ERROR', message: '서버 데이터를 처리할 수 없습니다.' }
    if (error instanceof Problem) {
      status = error.status
      body = { code: error.code, message: error.message }
    } else if (error instanceof z.ZodError) {
      status = 400
      body = {
        code: 'VALIDATION_ERROR', message: '입력값을 확인해 주세요.',
        details: error.issues.map(issue => ({
          path: issue.path.join('.'),
          message: issue.code === 'custom' && issue.message !== 'Invalid input' ? issue.message : '올바른 값을 입력해 주세요.',
        })),
      }
    } else if (error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number' && error.statusCode < 500) {
      status = error.statusCode
      body = { code: 'INVALID_REQUEST', message: '요청 형식과 크기를 확인해 주세요.' }
    }
    return reply.code(status).send(body)
  })
}
