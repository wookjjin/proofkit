import { ofetch } from 'ofetch'
import { errorSchema, type ApiError } from '@proofkit/contracts'

export const http = ofetch.create({ baseURL: '/api', retry: 0, timeout: 8000 })

export function failure(error: unknown): ApiError {
  if (error && typeof error === 'object' && 'data' in error) {
    const result = errorSchema.safeParse(error.data)
    if (result.success) return result.data
  }
  return { code: 'NETWORK', message: 'API 서버에 연결할 수 없습니다. 서버를 확인하고 다시 시도해 주세요.' }
}
