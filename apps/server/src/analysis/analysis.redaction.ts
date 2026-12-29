import type { RunSnapshot } from '@proofkit/contracts'
import { createRedactor } from '../evidence/evidence.redaction.ts'

function normalize(text: string) {
  return text.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, '')
}

export function analysisRedactor({ scenario, project }: RunSnapshot) {
  const values = scenario.steps.flatMap(step => 'value' in step ? [step.value] : [])
  const known = values.map(normalize)
  const forms = known.map(value => encodeURIComponent(Buffer.from(value).toString()).replaceAll('%20', '+'))
  const protectedValues = [...known, ...forms, project.id, scenario.id, ...scenario.steps.map(s => s.id)]
  const mask = createRedactor(protectedValues, 16384)
  let changed = 0
  function clean(raw: string, limit: number) {
    // Never forward undecodable or deeply escaped fragments.
    let value = normalize(raw)
    if (value.includes('%')) value = mask(value)
    for (let i = 0; i < 2 && /%[a-f\d]{2}/i.test(value); i++) {
      try { value = normalize(decodeURIComponent(value.replaceAll('+', ' '))) }
      catch { value = '[hidden]' }
    }
    // Mask field names before known values can alter a credential marker.
    value = value
      .replace(/(?:[a-z][a-z0-9+.-]{0,24}:\/\/|www\.)\S+/gi, '[hidden]')
      .replace(/(?:session(?:[ _-]?id)?|세션|passwd|pwd|credentials?|headers?|body|x-auth|key|auth|jwt|시크릿|토큰|쿠키)\s*["']?\s*[:=].*/is, '[hidden]')
      .replace(/(?:세션|토큰|쿠키|비밀번호|bearer|authorization|password|cookie|secret|token|api[ _-]?key).*/is, '[hidden]')
      .replace(/\S+/g, word => /[\w-]+\.[\w-]+\.[\w-]+/.test(word) ? '[hidden]' : word)
      .replace(/\b[\w.-]+\.(?:local|internal|test|localhost|lan|corp)\b(?::\d+)?/gi, '[hidden]')
      .replace(/(?:\blocalhost|\b(?:\d{1,3}\.){3}\d{1,3})(?::\d+)?/gi, '[hidden]')
      .replace(/(?:[a-z]:[\\/]|file:|~?[\\/]).*/is, '[hidden]')
      .replace(/\S*(?:%[a-f\d]{2}|@|:\/\/|[?#])\S*/gi, '[hidden]')
      .replace(/[a-z\d_-]{24,}/gi, '[hidden]')
      .replace(/\s+/g, ' ').trim() || '[hidden]'
    value = mask(value)
    if (value !== raw) changed++
    return value.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '')
  }
  return { clean, count: () => changed }
}
