import { z } from 'zod'
import { idSchema } from './project.ts'
import { runCode, runSchema, stepResultSchema } from './run.ts'
import { locatorSchema, stepLimit } from './scenario.ts'

export const analysisLimits = { bytes: 16384, steps: 20, console: 10, pageerror: 5, network: 10 } as const
const count = z.int().nonnegative()
const text = (limit: number) => z.string().min(1).max(limit)
const stepRef = z.string().regex(/^step-[1-9]\d{0,2}$/)
const locator = locatorSchema.refine(target => target.value.length <= 200)
export const analysisStepSchema = z.strictObject({
  ref: stepRef, index: z.int().min(1).max(stepLimit), action: stepResultSchema.shape.action,
  status: z.enum(['passed', 'failed', 'skipped']), durationMs: count.optional(),
  error: runCode.optional(), locator: locator.optional(),
})
export const analysisMethod = z.enum(['GET','POST','PUT','PATCH','DELETE','OPTIONS','HEAD','OTHER'])
export const analysisResource = z.enum(['document','stylesheet','image','media','font','script','texttrack',
  'xhr','fetch','eventsource','websocket','manifest','other'])
const common = { stepRef: stepRef.optional(), count: z.int().positive() }
const network = { ...common, ref: z.string().regex(/^network-[1-9]\d{0,2}$/),
  method: analysisMethod, resourceType: analysisResource }
export const analysisDiagnosticSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...common, ref: z.string().regex(/^console-[1-9]\d{0,2}$/),
    type: z.enum(['warning', 'error']), message: text(500) }),
  z.strictObject({ ...common, ref: z.string().regex(/^pageerror-[1-9]\d{0,2}$/),
    type: z.literal('pageerror'), message: text(500) }),
  z.strictObject({ ...network, type: z.literal('httpError'), status: z.int().min(400).max(599) }),
  z.strictObject({ ...network, type: z.literal('requestFailed') }),
])
export type AnalysisDiagnostic = z.infer<typeof analysisDiagnosticSchema>
export const analysisContextSchema = z.strictObject({
  schemaVersion: z.literal(1), failureKind: runSchema.shape.failureKind.unwrap(), error: runCode,
  durationMs: count, failedStep: z.int().positive().max(stepLimit).nullable(), requirements: text(1000).optional(),
  steps: z.array(analysisStepSchema).min(1).max(analysisLimits.steps),
  diagnostics: z.array(analysisDiagnosticSchema).max(25),
  evidenceStatus: z.enum(['complete','partial','unavailable']),
}).refine(data => {
  const refs = new Set(data.steps.map(s => s.ref))
  const failed = data.steps.filter(s => s.status === 'failed')
  return refs.size === data.steps.length && data.steps.every(s => s.ref === 'step-' + s.index)
    && failed.length <= 1 && (failed[0]?.index ?? null) === data.failedStep
    && new Set(data.diagnostics.map(d => d.ref)).size === data.diagnostics.length
    && data.diagnostics.every(d => !d.stepRef || refs.has(d.stepRef))
    && (['console','pageerror','network'] as const).every(key =>
      data.diagnostics.filter(d => d.ref.startsWith(key + '-')).length <= analysisLimits[key])
    && new TextEncoder().encode(JSON.stringify(data)).length <= analysisLimits.bytes
})
export type AnalysisContext = z.infer<typeof analysisContextSchema>

export const analysisPreviewQuerySchema = z.strictObject({
  includeRequirements: z.enum(['true','false']).optional().transform(value => value === 'true'),
})
export const analysisPreviewSchema = z.strictObject({
  previewId: idSchema, runId: idSchema, expiresAt: z.iso.datetime(),
  options: z.strictObject({ includeRequirements: z.boolean() }),
  payload: analysisContextSchema,
  summary: z.strictObject({ redactedCount: count, omittedSteps: count, omittedDiagnostics: count,
    payloadBytes: count.max(analysisLimits.bytes) }),
  excluded: z.array(z.enum(['inputValues','requirements','screenshots','trace','urls','expectedValues'])),
  warnings: z.array(text(300)),
})
export type AnalysisPreview = z.infer<typeof analysisPreviewSchema>
export const analysisRequestSchema = z.strictObject({ previewId: idSchema, regenerate: z.boolean() })
export type AnalysisRequest = z.infer<typeof analysisRequestSchema>

const level = z.enum(['low','medium','high'])
export const analysisCategorySchema = z.enum(['locator','assertion','timing','navigation','network',
  'application','configuration','infrastructure','unknown'])
export const analysisStatusSchema = z.strictObject({ configured: z.boolean() })
export const analysisReferenceSchema = z.string().regex(/^(step|network|console|pageerror)-[1-9]\d{0,2}$/)
const references = z.array(analysisReferenceSchema)
  .min(1).max(10).refine(ids => new Set(ids).size === ids.length)
export const analysisResultSchema = z.strictObject({
  schemaVersion: z.literal(1), summary: text(1000), category: analysisCategorySchema, confidence: level,
  causes: z.array(z.strictObject({ description: text(500), evidenceRefs: references })).max(5),
  suggestions: z.array(z.strictObject({ priority: level, description: text(500) })).max(5),
  limitations: z.array(text(500)).max(5),
}).refine(result => result.category === 'unknown' ? result.limitations.length > 0 : result.causes.length > 0)
export type AnalysisResult = z.infer<typeof analysisResultSchema>
export function analysisResultFor(context: AnalysisContext) {
  const refs = new Set([...context.steps, ...context.diagnostics].map(item => item.ref))
  return analysisResultSchema.refine(result =>
    result.causes.every(c => c.evidenceRefs.every(id => refs.has(id))) &&
    (context.failedStep !== null || context.diagnostics.length > 0 || result.category === 'unknown'))
}
export const analysisRecordSchema = z.strictObject({
  id: idSchema, runId: idSchema, createdAt: z.iso.datetime(), model: text(200), result: analysisResultSchema,
  evidenceRefs: z.array(analysisReferenceSchema).min(1).max(45), includeRequirements: z.boolean(),
  usage: z.strictObject({ inputTokens: count, outputTokens: count }).optional(),
}).refine(record => {
  const allowed = new Set(record.evidenceRefs)
  return allowed.size === record.evidenceRefs.length &&
    record.result.causes.every(c => c.evidenceRefs.every(ref => allowed.has(ref)))
})
export type AnalysisRecord = z.infer<typeof analysisRecordSchema>
export const analysisHistorySchema = z.strictObject({
  items: z.array(analysisRecordSchema), unreadableCount: count,
})
export type AnalysisHistory = z.infer<typeof analysisHistorySchema>
