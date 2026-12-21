import { ref, watch, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import { idSchema } from '@proofkit/contracts'
import { failure } from '../shared/http'

export function useProjects<T>(load: (id: string, signal: AbortSignal) => Promise<T>) {
  const route = useRoute()
  const data = shallowRef<T>()
  const message = ref('')
  const attempt = ref(0)
  watch(() => [route.path, attempt.value], async (_, previous, cleanup) => {
    data.value = undefined
    message.value = ''
    const id = String(route.params.projectId ?? '')
    if (id && !idSchema.safeParse(id).success) {
      message.value = '프로젝트 주소가 올바르지 않습니다.'
      return
    }
    const controller = new AbortController()
    cleanup(() => controller.abort())
    try {
      const result = await load(id, controller.signal)
      if (!controller.signal.aborted) data.value = result
    } catch (error) {
      if (!controller.signal.aborted) message.value = failure(error).message
    }
  }, { immediate: true })
  return { data, message, retry: () => attempt.value++ }
}
