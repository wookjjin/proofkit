import { z } from 'zod'
import { idSchema } from './project.ts'
import { runCode, runSchema } from './run.ts'
import { evidenceTypes } from './evidence.ts'

const durationMs = z.int().nonnegative()
const step = z.strictObject({ stepId: idSchema })
export const reporterSchema = z.discriminatedUnion('type', [
  step.extend({ type: z.literal('step.started') }),
  step.extend({ type: z.literal('step.passed'), durationMs }),
  step.extend({ type: z.literal('step.failed'), durationMs, error: runCode }),
  z.strictObject({ type: z.literal('checkpoint') }),
])
export type ReporterMessage = z.infer<typeof reporterSchema>

const envelope = z.strictObject({ runId: idSchema, timestamp: z.iso.datetime(), seq: z.int().positive() })
const atStep = envelope.extend({ stepId: idSchema })
export const runEventSchema = z.discriminatedUnion('type', [
  envelope.extend({ type: z.literal('run.started'), payload: z.strictObject({ total: z.int().positive() }) }),
  atStep.extend({ type: z.literal('step.started'), payload: z.strictObject({}) }),
  atStep.extend({ type: z.literal('step.passed'), payload: z.strictObject({ durationMs }) }),
  atStep.extend({ type: z.literal('step.failed'), payload: z.strictObject({ durationMs, error: runCode.optional() }) }),
  envelope.extend({ type: z.literal('evidence.saved'), payload: z.strictObject({
    id: idSchema, type: z.enum(evidenceTypes),
  }) }),
  envelope.extend({ type: z.literal('run.completed'), payload: z.strictObject({
    status: z.enum(['passed', 'failed', 'cancelled']), durationMs, failureKind: runSchema.shape.failureKind,
  }) }),
])
export type RunEvent = z.infer<typeof runEventSchema>
