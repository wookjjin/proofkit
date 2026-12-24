import { reporterSchema, type ReporterMessage } from '@proofkit/contracts'

export function parseLines(receive: (message: ReporterMessage) => void) {
  let pending = ''
  let discard = false
  return (chunk: string) => {
    const parts = chunk.split('\n')
    for (const [index, part] of parts.entries()) {
      if (pending.length + part.length > 4096) discard = true
      if (!discard) pending += part
      if (index === parts.length - 1) break
      const line = pending
      pending = ''
      if (discard) {
        discard = false
        continue
      }
      let value: unknown
      try { value = JSON.parse(line) } catch { continue }
      const parsed = reporterSchema.safeParse(value)
      if (parsed.success) receive(parsed.data)
    }
  }
}
