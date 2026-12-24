<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import type { Run, Evidence } from '@proofkit/contracts'

const props = defineProps<{ run: Run, connection: string, evidence?: Evidence }>()
const done = computed(() => props.run.stepResults.filter(s => s.status === 'passed' || s.status === 'failed').length)
const now = ref(Date.now())
const timer = setInterval(() => { now.value = Date.now() }, 1000)
onUnmounted(() => clearInterval(timer))
const elapsed = computed(() => Math.max(0, Math.floor((now.value - Date.parse(props.run.startedAt ?? props.run.createdAt)) / 1000)))
const summary = computed(() => props.evidence?.summary)
</script>
<template>
  <div class="run-progress">
    <div><strong>{{ done }} / {{ run.stepResults.length }}단계 완료</strong><span>{{ elapsed }}초 경과</span></div>
    <progress :value="done" :max="run.stepResults.length" aria-label="완료한 단계 수"></progress>
    <p v-if="summary && evidence?.artifacts.length" class="run-diagnostics">
      <span>증거 {{ evidence.artifacts.length }}개</span>
      <span>콘솔·페이지 {{ summary.consoleErrors + summary.consoleWarnings + summary.pageErrors }}건</span>
      <span>네트워크 오류 {{ summary.failedRequests + summary.httpErrors }}건</span>
    </p>
    <p v-else>증거 수집 준비 중</p>
    <p aria-live="polite">{{ connection }}</p>
  </div>
</template>
