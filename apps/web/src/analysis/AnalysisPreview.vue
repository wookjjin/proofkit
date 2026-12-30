<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { AnalysisPreview } from '@proofkit/contracts'
import { failure } from '../shared/http'
import { analysisApi } from './analysis.api'

const props = defineProps<{ runId: string, configured: boolean, regenerate: boolean }>()
const emit = defineEmits<{ close: [], approve: [id: string] }>()
const approveLabel = computed(() => props.regenerate ? '승인하고 재분석' : '승인하고 분석')
const api = analysisApi(props.runId)
const dialog = ref<HTMLDialogElement>()
const preview = ref<AnalysisPreview>()
const include = ref(false)
const checked = ref(false)
const expired = ref(false)
const retry = ref(0)
const error = ref('')
const excluded = {
  inputValues: '입력값', requirements: '요구사항', screenshots: '화면 캡처',
  trace: 'Trace', urls: 'URL', expectedValues: '기대값',
}
onMounted(() => dialog.value?.showModal())
watch([include, retry], async (_, __, cleanup) => {
  const controller = new AbortController()
  let timer: number | undefined
  cleanup(() => { controller.abort(); window.clearTimeout(timer) })
  checked.value = expired.value = false
  preview.value = undefined
  error.value = ''
  try {
    const data = await api.preview(include.value, controller.signal)
    if (controller.signal.aborted) return
    preview.value = data
    timer = window.setTimeout(() => {
      expired.value = true
      checked.value = false
    }, Math.max(0, Date.parse(data.expiresAt) - Date.now()))
  } catch (cause) {
    if (!controller.signal.aborted) error.value = failure(cause).message
  }
}, { immediate: true })
function dismiss() {
  dialog.value?.close()
  emit('close')
}
function approve() {
  const data = preview.value
  if (!data || !checked.value || !props.configured || data.options.includeRequirements !== include.value) return
  if (Date.parse(data.expiresAt) <= Date.now()) { expired.value = true; return }
  checked.value = false
  emit('approve', data.previewId)
  dismiss()
}
</script>
<template>
  <dialog ref="dialog" class="analysis-review" aria-labelledby="review-title" @cancel.prevent="dismiss">
    <h2 id="review-title" autofocus tabindex="-1">AI 분석 전송 내용 검토</h2>
    <p>OpenAI에 보낼 내용에 민감정보가 남아 있는지 확인하세요. 요청 시 비용이 발생할 수 있습니다.</p>
    <label><input v-model="include" type="checkbox"> 요구사항 포함</label>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-else-if="!preview" aria-live="polite">전송 내용을 준비하고 있습니다…</p>
    <template v-if="preview">
      <strong>{{ preview.payload.error }} · {{ preview.payload.durationMs }}ms</strong>
      <p>단계 {{ preview.payload.steps.length }}개와 진단 {{ preview.payload.diagnostics.length }}건을 보냅니다. ({{ preview.summary.payloadBytes }}바이트)</p>
      <p>정제 {{ preview.summary.redactedCount }}건 · 생략된 단계 {{ preview.summary.omittedSteps }}개 / 진단 {{ preview.summary.omittedDiagnostics }}건</p>
      <p>제외 항목 · {{ preview.excluded.map(key => excluded[key]).join(', ') }}</p>
      <p v-for="warning in preview.warnings" :key="warning">{{ warning }}</p>
      <details :key="preview.previewId" open>
        <summary>실제 전송 JSON</summary>
        <pre tabindex="0" aria-label="전송 데이터">{{ JSON.stringify(preview.payload, null, 2) }}</pre>
      </details>
      <p v-if="expired" role="alert">검토 시간이 만료됐습니다. 다시 확인해 주세요.</p>
      <p v-else-if="!configured">서버에 OpenAI 설정이 필요합니다. 전송할 수 없습니다.</p>
      <template v-else>
        <p>{{ new Date(preview.expiresAt).toLocaleTimeString('ko-KR') }}까지 승인할 수 있습니다.</p>
        <label><input v-model="checked" type="checkbox"> 전송할 내용을 확인했습니다.</label>
      </template>
    </template>
    <div class="actions">
      <button @click="dismiss">취소</button>
      <button v-if="expired || error" @click="retry++">미리보기 갱신</button>
      <button v-else class="primary" :disabled="!configured || !checked || !preview" @click="approve">
        {{ approveLabel }}
      </button>
    </div>
  </dialog>
</template>
