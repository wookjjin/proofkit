import { analysisReferenceSchema } from '@proofkit/contracts'

const labels = { step: '단계', pageerror: '페이지 오류', console: '콘솔', network: '네트워크' }
export function referenceTarget(id: string) {
  if (!analysisReferenceSchema.safeParse(id).success) return
  const [channel, number] = id.split('-')
  const type = channel as keyof typeof labels
  const index = Number(number)
  if (index > 200) return
  return { type, index, label: type === 'step' ? number + '단계' : labels[type] + ' ' + number }
}
export type ReferenceTarget = NonNullable<ReturnType<typeof referenceTarget>>
