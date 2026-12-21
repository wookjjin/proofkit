import { randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { z } from '@proofkit/contracts'
import { missing, Problem } from './errors.ts'

export const maxBytes = 1024 * 1024

// Single local process. Each read-modify-write finishes synchronously before the next request.
export function storage(root: string) {
  function path(...parts: string[]) {
    let current = resolve(root)
    for (const part of ['', ...parts]) {
      if (part && (!/^[a-z0-9.-]+$/i.test(part) || part === '.' || part === '..')) throw missing()
      current = join(current, part)
      if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error('Unexpected link')
    }
    return current
  }
  return {
    path,
    list(...parts: string[]) {
      const dir = path(...parts)
      return lstatSync(dir, { throwIfNoEntry: false }) ? readdirSync(dir).sort() : []
    },
    read<T>(schema: z.ZodType<T>, ...parts: string[]): T {
      const file = path(...parts)
      const stat = lstatSync(file, { throwIfNoEntry: false })
      if (!stat) throw missing()
      if (!stat.isFile() || stat.size > maxBytes) throw new Error('Invalid file')
      const result = schema.safeParse(JSON.parse(readFileSync(file, 'utf8')))
      if (!result.success) throw new Error('Invalid stored data')
      return result.data
    },
    write(data: unknown, ...parts: string[]) {
      const json = JSON.stringify(data)
      if (Buffer.byteLength(json) > maxBytes) throw new Problem(413, 'TOO_LARGE', '저장 크기를 초과했습니다.')
      const dest = path(...parts)
      const dir = path(...parts.slice(0, -1))
      mkdirSync(dir, { recursive: true, mode: 0o700 })
      const tmp = join(dir, randomUUID() + '.tmp')
      try {
        writeFileSync(tmp, json, { flag: 'wx', mode: 0o600 })
        renameSync(tmp, dest)
      } finally {
        if (lstatSync(tmp, { throwIfNoEntry: false })) unlinkSync(tmp)
      }
      return data
    },
  }
}
export type Storage = ReturnType<typeof storage>
