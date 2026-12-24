export function safeUrl(raw: string) {
  try {
    const url = new URL(raw)
    if (['http:', 'https:'].includes(url.protocol)) return url.origin + url.pathname
  } catch { /* Only HTTP paths are useful here. */ }
  return '[hidden]'
}

export function createRedactor(values: string[], limit = 512) {
  // Match the longest known values first, including path-encoded form data.
  const patterns = new Set<string>()
  for (const value of values) {
    if (!value) continue
    patterns.add(value)
    patterns.add(encodeURIComponent(Buffer.from(value).toString()))
  }
  const ordered = [...patterns].sort((a, b) => b.length - a.length)
  return (raw: string) => {
    let text = raw.slice(0, 16384)
    for (const pattern of ordered) text = text.replaceAll(pattern, '•')
    return text.replace(/https?:\/\/[^\s]+/gi, safeUrl)
      .replace(/[?#][^\s]*/g, '[hidden]')
      .replace(/(?:authorization|cookie|password|비밀번호|api[_-]?key|token|secret|bearer).*/is, '[hidden]')
      .replace(/sk-[\w-]+|[\w.+-]+@[\w.-]+/gi, '[hidden]')
      .slice(0, limit)
  }
}
