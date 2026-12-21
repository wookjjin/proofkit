import { z } from 'zod'
import { title, description } from './project.ts'
import { createScenarioSchema, locatorSchema } from './scenario.ts'

export const generationStatusSchema = z.strictObject({ configured: z.boolean() })
export const generationRequestSchema = z.strictObject({
  requirements: z.string().trim().min(1).max(4000),
  locatorHints: z.array(z.strictObject({ description: title, target: locatorSchema })).max(20).optional(),
})
export type GenerationRequest = z.infer<typeof generationRequestSchema>
export const generatedSchema = createScenarioSchema.pick({ title: true, steps: true }).extend({ description })
  .refine(s => s.steps.length <= 30 && s.steps.some(step => step.action.startsWith('expect'))
    && s.steps.every(step => !('id' in step)))
export const generationResultSchema = z.strictObject({
  draft: generatedSchema.safeExtend({ requirements: generationRequestSchema.shape.requirements }),
  warnings: z.array(z.strictObject({ code: z.literal('LOCATOR_REVIEW_REQUIRED'), message: title })).min(1),
})
export type GenerationResult = z.infer<typeof generationResultSchema>
