import type { Project, ProjectCheck } from '@proofkit/contracts'
import { Problem } from '../shared/errors.ts'

export async function checkProject(project: Project, approved: string[]): Promise<ProjectCheck> {
  const url = new URL(project.baseUrl)
  if (!approved.includes(url.origin) || !project.allowedOrigins.includes(url.origin)) {
    throw new Problem(403, 'CHECK_DISABLED', '서버의 PROOFKIT_CHECK_ORIGINS에 이 프로젝트의 Origin을 등록해 주세요.')
  }
  const start = performance.now()
  const signal = AbortSignal.timeout(Math.min(project.timeoutMs, 5000))
  const timing = () => ({ durationMs: Math.round(performance.now() - start), checkedAt: new Date().toISOString() })
  try {
    const response = await fetch(url, { method: 'HEAD', signal, redirect: 'manual', credentials: 'omit' })
    return { reachable: true, statusCode: response.status, ...timing() }
  } catch {
    return { reachable: false, reason: signal.aborted ? 'timeout' : 'connection', ...timing() }
  }
}
