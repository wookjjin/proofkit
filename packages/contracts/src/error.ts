import { z } from 'zod'

export const errorSchema = z.strictObject({
  code: z.string(),
  message: z.string(),
  details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
})
export type ApiError = z.infer<typeof errorSchema>
