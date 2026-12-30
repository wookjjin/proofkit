<script setup lang="ts">
import { computed, ref } from 'vue'
import AnalysisHistory from './AnalysisHistory.vue'
import AnalysisPreview from './AnalysisPreview.vue'
import AnalysisResult from './AnalysisResult.vue'
import { useAnalysis } from './useAnalysis'

const props = defineProps<{ runId: string }>()
defineEmits<{ locate: [id: string] }>()
const reviewing = ref(false)
const { history, configured, current, selected, message, notice, loading, sending, ready, refresh, submit } = useAnalysis(props.runId)
const reviewLabel = computed(() => current.value ? '다시 분석' : '전송 내용 검토')
</script>
<template>
  <section class="analysis" aria-labelledby="analysis-title">
    <div class="heading">
      <h2 id="analysis-title">AI 실패 분석</h2>
      <AnalysisHistory v-if="history.items.length > 1" v-model="selected" :items="history.items" />
    </div>
    <p v-if="history.unreadableCount" role="alert">분석 기록 {{ history.unreadableCount }}건을 읽지 못했습니다. 저장 파일을 확인하세요.</p>
    <AnalysisResult v-if="current" :record="current" @locate="$emit('locate', $event)" />
    <p v-else-if="ready">실행 단계와 진단 기록으로 가능한 원인을 확인하세요. 전송 전에 내용을 직접 검토할 수 있습니다.</p>
    <p v-if="ready && !configured && !message">서버에서 OPENAI_API_KEY와 OPENAI_MODEL을 설정하면 분석을 요청할 수 있습니다.</p>
    <p aria-live="polite">{{ loading ? '기록을 확인하고 있습니다…' : sending ? '분석을 요청했습니다. 결과를 기다리고 있습니다…' : notice }}</p>
    <p v-if="message" role="alert">{{ message }}</p>
    <div v-if="!loading" class="analysis-links">
      <button v-if="ready" :disabled="sending" @click="reviewing = true">{{ reviewLabel }}</button>
      <button v-if="message || !ready || !configured" :disabled="sending" @click="refresh">기록 새로고침</button>
    </div>
    <AnalysisPreview v-if="reviewing" :run-id="runId" :configured="configured" :regenerate="!!current"
      @close="reviewing = false" @approve="submit" />
  </section>
</template>
