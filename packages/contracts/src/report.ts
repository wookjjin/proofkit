import { z } from 'zod'
import { idSchema } from './project.ts'
import { artifactSchema, evidenceSchema } from './evidence.ts'
import { runSchema, stepResultSchema } from './run.ts'

export const reportQuery = z.strictObject({ format: z.enum(['html', 'markdown', 'json']) })
export type ReportFormat = z.infer<typeof reportQuery>['format']
const count = z.int().nonnegative()
export const reportSchema = z.strictObject({
  schemaVersion: z.literal(1), generatedAt: z.iso.datetime(),
  project: z.strictObject({ id: idSchema, name: z.string() }),
  scenario: z.strictObject({ id: idSchema, title: z.string(), revision: z.int().positive(), requirements: z.string().optional() }),
  run: runSchema.pick({ id: true, startedAt: true, failureKind: true, error: true }).extend({
    status: z.enum(['passed', 'failed', 'cancelled']), completedAt: z.iso.datetime(), durationMs: count,
  }),
  summary: z.strictObject({ total: count, passed: count, failed: count, skipped: count }),
  steps: z.array(stepResultSchema.extend({ status: z.enum(['passed', 'failed', 'skipped']) })).min(1).max(200),
  diagnostics: evidenceSchema.shape.summary.nullable(),
  evidenceStatus: evidenceSchema.shape.status,
  evidence: z.array(artifactSchema.pick({ id: true, type: true, sizeBytes: true, createdAt: true }).extend({
    href: z.url({ protocol: /^http$/, hostname: /^(localhost|127\.0\.0\.1)$/ }),
  })),
  warnings: z.array(z.string()),
})
export type RunReport = z.infer<typeof reportSchema>
