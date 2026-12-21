import { z } from 'zod'

export const idSchema = z.uuidv4()
export const paramsSchema = z.strictObject({ id: idSchema })
export const metadata = {
  id: idSchema, createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
}
export const title = z.string().trim().min(1).max(200)
export const description = z.string().max(4000)

export function httpUrl(value: string, base?: string) {
  try {
    const url = new URL(value, base)
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url
  } catch { return undefined }
}

const baseUrl = z.string().trim().max(2048).regex(/^https?:\/\//i)
  .refine(value => !!httpUrl(value), 'HTTP(S) 주소를 확인해 주세요.')
const origin = baseUrl.refine(value => {
  const url = httpUrl(value)
  return url && url.href === url.origin + '/'
}, 'Origin만 입력해 주세요.').transform(value => new URL(value).origin)

const fields = z.strictObject({
  name: title, description: description.optional(), baseUrl,
  allowedOrigins: z.array(origin).max(32),
  timeoutMs: z.int().min(1).max(120000),
  viewport: z.strictObject({ width: z.int().min(1).max(8192), height: z.int().min(1).max(8192) }),
})
export const createProjectSchema = fields.extend({
  allowedOrigins: fields.shape.allowedOrigins.default([]),
  timeoutMs: fields.shape.timeoutMs.default(10000),
  viewport: fields.shape.viewport.default({ width: 1280, height: 720 }),
})
export const patchProjectSchema = fields.partial().refine(data => Object.keys(data).length > 0)
export const projectSchema = fields.extend(metadata).refine(
  p => p.allowedOrigins.includes(httpUrl(p.baseUrl)?.origin ?? ''), { path: ['allowedOrigins'] },
)
export type Project = z.infer<typeof projectSchema>

export const checkSchema = z.strictObject({
  reachable: z.boolean(),
  statusCode: z.int().optional(),
  durationMs: z.int().nonnegative(),
  checkedAt: z.iso.datetime(),
  reason: z.enum(['timeout', 'connection']).optional(),
})
export type ProjectCheck = z.infer<typeof checkSchema>
export type ProjectInput = z.input<typeof createProjectSchema>
