import { z } from 'zod'

export const healthSchema = z.object({ status: z.literal('ok') })
export type Health = z.infer<typeof healthSchema>

export { z } from 'zod'
export * from './project.ts'
export * from './scenario.ts'
export * from './error.ts'
export * from './run.ts'
export * from './generation.ts'
export * from './evidence.ts'
export * from './run.event.ts'
export * from './report.ts'
export * from './analysis.ts'
