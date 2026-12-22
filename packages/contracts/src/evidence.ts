import { z } from 'zod'
import { idSchema } from './project.ts'

const timestamp = z.iso.datetime()
const event = z.strictObject({ timestamp, stepId: idSchema.optional() })
export const consoleEventSchema = event.extend({
  level: z.enum(['warning', 'error', 'pageerror']), message: z.string().max(1024),
})
const request = event.extend({ method: z.string(), url: z.string(), resourceType: z.string() })
export const networkEventSchema = z.discriminatedUnion('type', [
  request.extend({ type: z.literal('httpError'), status: z.int().min(400).max(599) }),
  request.extend({ type: z.literal('requestFailed'), message: z.string() }),
])
export const evidenceTypes = ['screenshot', 'console', 'pageerror', 'network', 'trace'] as const
export type EvidenceType = typeof evidenceTypes[number]
export const artifactSchema = z.strictObject({
  id: idSchema, runId: idSchema, stepId: idSchema.optional(), type: z.enum(evidenceTypes),
  fileName: z.string(), mimeType: z.string(), sizeBytes: z.int().positive(), createdAt: timestamp,
})
export const evidenceSchema = z.strictObject({
  runId: idSchema, status: z.enum(['collecting', 'complete', 'partial', 'unavailable']),
  summary: z.strictObject({
    consoleWarnings: z.int().nonnegative(), consoleErrors: z.int().nonnegative(),
    pageErrors: z.int().nonnegative(), failedRequests: z.int().nonnegative(),
    httpErrors: z.int().nonnegative(), dropped: z.int().nonnegative(),
  }),
  artifacts: z.array(artifactSchema).max(5), issues: z.array(z.string()),
})
export type Evidence = z.infer<typeof evidenceSchema>
export type Artifact = z.infer<typeof artifactSchema>
