export function safeUrl(raw: string) {
  try {
    const url = new URL(raw)
    if (['http:', 'https:'].includes(url.protocol)) return (url.origin + url.pathname).slice(0, 512)
  } catch { /* Only HTTP paths are useful here. */ }
  return '[hidden]'
}

export function redact(raw: string, values: string[]) {
  let text = raw.slice(0, 4096)
  for (const value of values) if (value) text = text.replaceAll(value, '•').slice(0, 4096)
  return text.replace(/https?:\/\/[^\s]+/gi, safeUrl)
    .replace(/[?#][^\s]*/g, '[hidden]')
    .replace(/(?:authorization|cookie|password|비밀번호|api[_-]?key|token|secret|bearer).*/gi, '[hidden]')
    .replace(/sk-[\w-]+|[\w.+-]+@[\w.-]+/gi, '[hidden]')
    .slice(0, 512)
}
