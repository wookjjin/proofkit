import { computed, onMounted, ref } from 'vue'
import type { AnalysisHistory } from '@proofkit/contracts'
import { failure } from '../shared/http'
import { analysisApi } from './analysis.api'

export function useAnalysis(id: string) {
  const api = analysisApi(id)
  const history = ref<AnalysisHistory>({ items: [], unreadableCount: 0 })
  const selected = ref('')
  const current = computed(() => history.value.items.find(item => item.id === selected.value))
  const loading = ref(false)
  const sending = ref(false)
  const configured = ref(false)
  const ready = ref(false)
  const message = ref('')
  const notice = ref('')
  async function refresh() {
    if (loading.value || sending.value) return
    loading.value = true
    message.value = notice.value = ''
    ready.value = false
    const [records, status] = await Promise.allSettled([api.history(), api.configured()])
    if (records.status === 'fulfilled') {
      history.value = records.value
      selected.value = records.value.items[0]?.id ?? ''
      ready.value = !!selected.value || !records.value.unreadableCount
    } else message.value = failure(records.reason).message
    configured.value = status.status === 'fulfilled' && status.value
    if (status.status === 'rejected') message.value ||= '분석 설정을 확인할 수 없습니다.'
    loading.value = false
  }
  async function submit(previewId: string) {
    if (sending.value || loading.value || !ready.value || !configured.value) return
    sending.value = true
    message.value = notice.value = ''
    try {
      const record = await api.submit({ previewId, regenerate: history.value.items.length > 0 })
      history.value = { ...history.value, items: [record, ...history.value.items] }
      selected.value = record.id
      notice.value = '분석을 저장했습니다.'
    } catch (error) {
      const problem = failure(error)
      sending.value = false
      await refresh()
      const uncertain = ['NETWORK', 'AI_TIMEOUT', 'ANALYSIS_IN_PROGRESS'].includes(problem.code)
      message.value = problem.message + (uncertain ? ' 요청을 다시 보내기 전에 잠시 후 기록을 확인하세요.' : '')
    } finally { sending.value = false }
  }
  onMounted(refresh)
  return { history, configured, current, selected, message, notice, loading, sending, ready, refresh, submit }
}
