<script setup lang="ts">
import type { ReferenceTarget } from '../analysis/analysis.references'
import EvidenceViewer from './EvidenceViewer.vue'
import { useRoute } from 'vue-router'
import { computed, ref, watch, nextTick } from 'vue'
import { evidenceTypes, type Evidence, type StepResult, type Artifact } from '@proofkit/contracts'
import { failure } from '../shared/http'
import LoadState from '../shared/LoadState.vue'
import { getEvidence } from './evidence.api'

const props = defineProps<{ runId: string, steps: StepResult[], target?: ReferenceTarget }>()
const emit = defineEmits<{ missing: [] }>()
const selected = ref<{ file: Artifact, label: string, position?: number }>()
const route = useRoute()
const data = ref<Evidence>()
const message = ref('')
const attempt = ref(0)
const trace = computed(() => data.value?.artifacts.find(item => item.type === 'trace'))
const rows = computed(() => {
  const current = data.value
  if (!current) return []
  const s = current.summary
  const counts = {
    console: '경고 ' + s.consoleWarnings + '건 · 오류 ' + s.consoleErrors + '건',
    pageerror: s.pageErrors + '건',
    network: '요청 실패 ' + s.failedRequests + '건 · HTTP 오류 ' + s.httpErrors + '건',
  }
  return evidenceTypes.flatMap(type => {
    const file = current.artifacts.find(a => a.type === type)
    if (!file) return []
    const labels = {
      screenshot: file.fileName === 'success.png' ? '성공 화면' : '실패 화면',
      console: '콘솔', pageerror: '페이지 오류', network: '네트워크', trace: 'Playwright Trace',
    }
    const size = file.sizeBytes >= 1048576 ? (file.sizeBytes / 1048576).toFixed(1) + ' MB'
      : Math.ceil(file.sizeBytes / 1024) + ' KB'
    return [{ file, id: file.id, type, label: labels[type],
      info: type === 'screenshot' || type === 'trace' ? size : counts[type],
      action: type === 'trace' ? '다운로드' : type === 'screenshot' ? '열기' : '기록 보기' }]
  })
})
watch(() => [props.runId, attempt.value], async (_, __, cleanup) => {
  const controller = new AbortController()
  cleanup(() => controller.abort())
  selected.value = undefined
  data.value = undefined
  message.value = ''
  try {
    const result = await getEvidence(props.runId, controller.signal)
    if (!controller.signal.aborted) data.value = result
  } catch (error) {
    if (!controller.signal.aborted) message.value = failure(error).message
  }
}, { immediate: true })
watch([() => props.target, data, message], ([target]) => {
  if (!target || target.type === 'step' || (!data.value && !message.value)) return
  const row = rows.value.find(item => item.type === target.type)
  if (row) selected.value = { ...row, position: target.index }
  else emit('missing')
})
watch(() => [data.value, route.hash], async () => {
  if (!data.value || !route.hash.startsWith('#evidence-')) return
  await nextTick()
  document.getElementById(route.hash.slice(1))?.focus()
}, { immediate: true })
</script>
<template>
  <section class="evidence" aria-labelledby="evidence-title">
    <h2 id="evidence-title">실행 증거</h2>
    <p v-if="!data && !message">증거를 불러오는 중…</p>
    <LoadState v-else-if="!data" :message="message" @retry="attempt++" />
    <template v-else>
      <p v-if="data.status === 'unavailable'">이 실행에는 확인할 수 있는 증거가 없습니다.</p>
      <p v-if="data.issues.length" role="alert">{{ data.issues.join(' ') }}</p>
      <p v-if="data.summary.dropped">한도를 넘어 생략한 기록 {{ data.summary.dropped }}건</p>
      <ul v-if="rows.length" class="sheet">
        <li v-for="row in rows" :key="row.id" :id="'evidence-' + row.id" tabindex="-1">
          <strong>{{ row.label }}</strong>
          <span>{{ row.info }}</span>
          <button v-if="row.type !== 'trace'" :aria-label="row.label + ' 상세 보기'" @click="selected = row">상세 보기</button>
          <a v-if="row.type === 'trace' || row.type === 'screenshot'" :href="'/api/runs/' + runId + '/evidence/' + row.id" :aria-label="row.label + ' ' + row.action"
            :target="row.type === 'trace' ? undefined : '_blank'" rel="noopener noreferrer">{{ row.action }}</a>
        </li>
      </ul>
      <details v-if="trace" class="trace-help">
        <summary>로컬에서 Trace 열기</summary>
        <p>생성 시각 {{ new Date(trace.createdAt).toLocaleString('ko-KR') }}</p>
        <p>다운로드한 ZIP 경로를 지정해 저장소 루트에서 실행하세요.</p>
        <code>pnpm --dir apps/server exec playwright show-trace /path/to/trace.zip</code>
      </details>
      <EvidenceViewer v-if="selected" :key="selected.file.id" :position="selected.position" :file="selected.file" :steps="steps" :label="selected.label" @close="selected = undefined" />
      <p v-if="rows.length" class="run-note">화면과 Trace에 민감한 정보가 포함될 수 있습니다. 공유 전에 내용을 확인하세요.</p>
    </template>
  </section>
</template>
