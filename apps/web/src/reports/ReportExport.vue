<script setup lang="ts">
import { ref, watch } from 'vue'
import type { ReportFormat } from '@proofkit/contracts'
import { failure, http } from '../shared/http'

const props = defineProps<{ runId: string }>()
const dialog = ref<HTMLDialogElement>()
const message = ref('')
const busy = ref(false)
const options = [
  { format: 'html', name: 'HTML', hint: '브라우저에서 열람 및 인쇄' },
  { format: 'markdown', name: 'Markdown', hint: '문서와 이슈에 붙여넣기' },
  { format: 'json', name: 'JSON', hint: '구조화된 실행 데이터' },
] as const
let controller: AbortController | undefined
watch(() => props.runId, (_, __, cleanup) => {
  cleanup(() => controller?.abort())
}, { immediate: true })

async function download(format: ReportFormat) {
  if (busy.value) return
  busy.value = true
  message.value = ''
  const id = props.runId
  controller = new AbortController()
  try {
    const file = await http('/runs/' + id + '/report', { query: { format }, responseType: 'blob', signal: controller.signal })
    if (controller.signal.aborted) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = 'proofkit-' + id + '.' + (format === 'markdown' ? 'md' : format)
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  } catch (cause) {
    const body = (cause as { data?: unknown }).data
    const data = body instanceof Blob ? await body.text().then(text => JSON.parse(text)).catch(() => undefined) : body
    message.value = failure({ data }).message
  } finally { busy.value = false }
}
</script>
<template>
  <button @click="message = ''; dialog?.showModal()">보고서 내보내기</button>
  <dialog ref="dialog" class="export" aria-labelledby="export-title" @close="controller?.abort()">
    <h2 id="export-title">보고서 내보내기</h2>
    <p>공유 전에 민감정보를 확인하세요. 증거 링크는 이 컴퓨터에서 Proofkit을 실행해야 열립니다.</p>
    <button v-for="item in options" :key="item.format" :disabled="busy" @click="download(item.format)">
      {{ item.name }}<span>{{ item.hint }}</span>
    </button>
    <p v-if="message" role="alert">{{ message }}</p>
    <div class="actions"><button @click="dialog?.close()">닫기</button></div>
  </dialog>
</template>
