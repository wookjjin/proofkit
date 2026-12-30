<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { consoleEventSchema, networkEventSchema, type Artifact, type StepResult } from '@proofkit/contracts'
import { http } from '../shared/http'

const props = defineProps<{ position?: number, file: Artifact, label: string, steps: StepResult[] }>()
defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const path = '/runs/' + props.file.runId + '/evidence/' + props.file.id
const url = '/api' + path
const zoom = ref(0)
const filter = ref('')
const attempt = ref(0)
const error = ref(false)
const loading = ref(true)
const network = props.file.type === 'network'
const rows = ref<Array<{ position: number, time: string, step: number, kind: string, label: string, text: string }>>([])
const visible = computed(() => rows.value.filter(row => !filter.value || row.kind === filter.value))
const issue = () => { error.value = true; loading.value = false }
onMounted(() => dialog.value?.showModal())
watch(attempt, async (_, __, cleanup) => {
  const controller = new AbortController()
  cleanup(() => controller.abort())
  loading.value = true
  error.value = false
  if (props.file.type === 'screenshot') return
  try {
    const data = await http(path, { signal: controller.signal })
    if (controller.signal.aborted) return
    const entries = network ? networkEventSchema.array().max(200).parse(data) : consoleEventSchema.array().max(200).parse(data)
    rows.value = entries.map((item, index) => {
      const position = index + 1
      const time = new Date(item.timestamp).toLocaleTimeString('ko-KR', { hour12: false }) + item.timestamp.slice(19, 23)
      const step = props.steps.findIndex(s => s.stepId === item.stepId) + 1
      if ('level' in item) {
        const labels = { warning: '경고', error: '오류', pageerror: '페이지 오류' }
        return { position, time, step, kind: item.level, label: labels[item.level], text: item.message }
      }
      const label = item.type === 'httpError' ? 'HTTP ' + item.status : '요청 실패'
      const text = [item.method, item.url, item.resourceType, 'message' in item ? item.message : ''].join(' ')
      return { position, time, step, kind: item.type, label, text }
    })
    loading.value = false
    await nextTick()
    if (props.position) dialog.value?.querySelector<HTMLElement>('.cited')?.focus()
  } catch { if (!controller.signal.aborted) issue() }
}, { immediate: true })
</script>
<template>
  <dialog ref="dialog" class="viewer" aria-labelledby="viewer-title" @close="$emit('close')">
    <div class="heading">
      <h2 id="viewer-title">{{ label }}</h2>
      <button autofocus @click="dialog?.close()">닫기</button>
    </div>
    <div v-if="error">
      <p role="alert">증거 파일을 읽을 수 없습니다. 파일이 없거나 손상됐을 수 있습니다.</p>
      <button @click="attempt++">다시 시도</button>
    </div>
    <template v-else-if="file.type === 'screenshot'">
      <div class="zoom-tools">
        <button :disabled="zoom === 50" @click="zoom = Math.max(50, (zoom || 100) - 25)">축소</button>
        <button @click="zoom = 100">100%</button>
        <button :disabled="zoom === 300" @click="zoom = (zoom || 100) + 25">확대</button>
        <button @click="zoom = 0">화면에 맞추기</button>
        <a :href="url" :download="file.fileName">PNG 다운로드</a>
      </div>
      <p aria-live="polite">{{ loading ? '이미지를 불러오는 중…' : zoom ? zoom + '%' : '너비에 맞춤' }}</p>
      <div class="shot" tabindex="0" aria-label="화면 이미지">
        <img :key="attempt" :src="url" :alt="label" :style="{ width: zoom ? 'auto' : '100%', zoom: zoom ? zoom / 100 : 1 }"
          @load="loading = false" @error="issue">
      </div>
    </template>
    <p v-else-if="loading">기록을 불러오는 중…</p>
    <template v-else>
      <label v-if="file.type !== 'pageerror'">기록 유형
        <select v-model="filter">
          <option value="">전체</option>
          <option :value="network ? 'requestFailed' : 'warning'">{{ network ? '요청 실패' : '경고' }}</option>
          <option :value="network ? 'httpError' : 'error'">{{ network ? 'HTTP 오류' : '오류' }}</option>
        </select>
      </label>
      <p v-if="!visible.length">표시할 기록이 없습니다.</p>
      <p v-if="position && position > rows.length" role="alert">인용한 기록을 찾지 못했습니다.</p>
      <div v-for="row in visible" :key="row.position" class="log-entry" tabindex="-1" :class="{ cited: row.position === position }">
        <time>{{ row.time }}</time><span>{{ row.step ? row.step + '단계' : '단계 미상' }}</span>
        <strong>{{ row.label }}</strong><code>{{ row.text }}</code>
      </div>
    </template>
  </dialog>
</template>
