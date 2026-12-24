import { ref, watch } from 'vue'
import { idSchema, isActive, runEventSchema, type Evidence, type Run } from '@proofkit/contracts'
import { getEvidence } from '../evidence/evidence.api'
import { failure } from '../shared/http'
import { getRun } from './run.api'

export function useRunEvents(key: () => unknown) {
  const run = ref<Run>()
  const evidence = ref<Evidence>()
  const error = ref('')
  const connection = ref('')
  const canRetry = ref(false)
  const attempt = ref(0)

  watch([key, attempt], ([value], _, cleanup) => {
    run.value = undefined
    evidence.value = undefined
    error.value = ''
    canRetry.value = false
    connection.value = '연결 중'
    const parsed = idSchema.safeParse(value)
    if (!parsed.success) {
      error.value = '실행 주소를 확인해 주세요.'
      return
    }
    const id = parsed.data
    const controller = new AbortController()
    const { signal } = controller
    let stream: EventSource | undefined
    let retry: ReturnType<typeof setTimeout> | undefined
    let syncing = false
    let again = false
    let revision = 0
    cleanup(() => {
      controller.abort()
      stream?.close()
      clearTimeout(retry)
    })

    async function diagnostics() {
      const current = ++revision
      const data = await getEvidence(id, signal).catch(() => undefined)
      if (!signal.aborted && current === revision) evidence.value = data
    }

    function receive(message: MessageEvent) {
      if (signal.aborted || !run.value || !isActive(run.value)) return
      let data: unknown
      try { data = JSON.parse(message.data) } catch { return void sync() }
      const result = runEventSchema.safeParse(data)
      if (!result.success || result.data.runId !== id) return void sync()
      const event = result.data
      const seq = run.value.seq ?? 0
      if (event.seq <= seq) return
      if (event.seq !== seq + 1 || event.type === 'run.completed') return void sync()
      if ('stepId' in event) {
        const step = run.value.stepResults.find(item => item.stepId === event.stepId)
        if (!step) return void sync()
        if (event.type === 'step.started') step.status = 'running'
        else {
          step.status = event.type === 'step.passed' ? 'passed' : 'failed'
          step.durationMs = event.payload.durationMs
        }
      } else if (event.type === 'evidence.saved') void diagnostics()
      run.value.seq = event.seq
    }

    function connect() {
      const source = new EventSource('/api/runs/' + id + '/events')
      stream = source
      for (const option of runEventSchema.options) source.addEventListener(option.shape.type.value, receive)
      source.addEventListener('sync', () => void sync())
      source.onopen = () => {
        connection.value = '상태 동기화 중'
        void sync()
      }
      source.onerror = () => {
        if (signal.aborted || !run.value || !isActive(run.value)) return
        if (!canRetry.value) connection.value = '연결이 끊어졌습니다. 다시 연결하는 중입니다.'
        if (source.readyState === EventSource.CLOSED) stream = undefined
        canRetry.value = true
        retry ??= setTimeout(sync, 2000)
      }
    }

    async function sync() {
      if (signal.aborted || error.value || (run.value && !isActive(run.value))) return
      if (syncing) {
        again = true
        return
      }
      syncing = true
      try {
        const next = await getRun(id, signal)
        if (signal.aborted) return
        if ((next.seq ?? 0) >= (run.value?.seq ?? 0) || !isActive(next)) run.value = next
        clearTimeout(retry)
        retry = undefined
        if (!isActive(next)) {
          stream?.close()
          again = false
          return
        }
        if (!stream) connect()
        if (stream?.readyState === EventSource.OPEN) {
          connection.value = '실시간 연결됨'
          canRetry.value = false
        } else if (canRetry.value) retry = setTimeout(sync, 3000)
        void diagnostics()
      } catch (cause) {
        if (signal.aborted) return
        const problem = failure(cause)
        if (!run.value || ['RUN_SAVE_PENDING', 'RUN_UNREADABLE', 'NOT_FOUND'].includes(problem.code)) {
          stream?.close()
          clearTimeout(retry)
          again = false
          error.value = problem.message
        } else {
          canRetry.value = true
          connection.value = '상태를 불러오지 못했습니다. 다시 시도 중입니다.'
          clearTimeout(retry)
          retry = setTimeout(sync, 3000)
        }
      } finally {
        syncing = false
        if (again && !signal.aborted) {
          again = false
          void sync()
        }
      }
    }
    void sync()
  }, { immediate: true })
  return { run, evidence, error, connection, attempt, canRetry }
}
