<script setup lang="ts">
import EvidencePanel from '../evidence/EvidencePanel.vue'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { idSchema, isActive, runMessages, type Run } from '@proofkit/contracts'
import { actions } from '../scenarios/scenario.editor'
import { failure } from '../shared/http'
import LoadState from '../shared/LoadState.vue'
import RunButton from './RunButton.vue'
import { getRun } from './run.api'

const route = useRoute()
const run = ref<Run>()
const error = ref('')
const attempt = ref(0)
const labels = {
  queued: '준비 중', running: '실행 중', passed: '성공', failed: '실패', cancelled: '취소됨',
  pending: '대기', skipped: '건너뜀',
}
const kinds = { assertion: '실패', infrastructure: '실행 환경 오류', interrupted: '실행 중단' }
const scenario = computed(() => run.value ? '/projects/' + run.value.projectId + '/scenarios/' + run.value.scenarioId : '/projects')
const failed = computed(() => run.value?.stepResults.findIndex(step => step.status === 'failed') ?? -1)
function time(ms?: number | null) {
  return ms == null ? '—' : ms.toLocaleString('ko-KR') + ' ms'
}
watch(() => [route.params.runId, attempt.value], ([key], _, cleanup) => {
  run.value = undefined
  error.value = ''
  const id = idSchema.safeParse(key)
  if (!id.success) {
    error.value = '실행 주소를 확인해 주세요.'
    return
  }
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout>
  cleanup(() => {
    controller.abort()
    clearTimeout(timer)
  })
  async function poll(id: string) {
    try {
      const next = await getRun(id, controller.signal)
      if (controller.signal.aborted) return
      run.value = next
      if (isActive(next)) timer = setTimeout(() => poll(id), 1000)
    } catch (cause) {
      if (!controller.signal.aborted) error.value = failure(cause).message
    }
  }
  void poll(id.data)
}, { immediate: true })
</script>
<template>
  <LoadState v-if="error || !run" :message="error" @retry="attempt++" />
  <template v-else>
    <RouterLink :to="'/projects/' + run.projectId">프로젝트로 돌아가기</RouterLink>
    <div class="heading">
      <h1>{{ run.scenarioTitle }}</h1>
      <div class="actions run-actions">
        <RouterLink class="button" :to="scenario">시나리오 확인</RouterLink>
        <RunButton v-if="!isActive(run)" :id="run.scenarioId" :revision="run.scenarioRevision" repeat />
      </div>
    </div>
    <section class="sheet run-summary">
      <h2 role="status" aria-atomic="true" :data-state="run.status">실행 결과 / {{ labels[run.status] }}</h2>
      <p>버전 {{ run.scenarioRevision }} / Chromium <time :datetime="run.startedAt ?? run.createdAt">{{ new Date(run.startedAt ?? run.createdAt).toLocaleString('ko-KR') }}</time></p>
      <p v-if="run.durationMs != null">전체 소요 시간 {{ time(run.durationMs) }}</p>
      <p v-if="isActive(run)">실행이 끝나면 단계별 결과가 표시됩니다. 이 화면을 닫아도 실행은 계속됩니다.</p>
      <p v-if="run.failureKind && run.error" class="failure">
        <strong>{{ failed >= 0 ? (failed + 1) + '단계 ' : '' }}{{ kinds[run.failureKind] }}</strong>
        {{ runMessages[run.error] }}
      </p>
    </section>
    <h2>테스트 단계 {{ run.stepResults.length }}개</h2>
    <ol class="sheet run-steps">
      <li v-for="(step, i) in run.stepResults" :key="step.stepId">
        <span>{{ i + 1 }}</span>
        <strong>{{ actions[step.action] }}</strong>
        <span :data-state="step.status">{{ labels[step.status] }}</span>
        <span>{{ time(step.durationMs) }}</span>
      </li>
    </ol>
    <p class="run-note">검증 단계가 모두 통과해야 성공으로 판정합니다. 콘솔이나 네트워크 경고만으로 실패하지 않습니다.</p>
    <EvidencePanel v-if="!isActive(run)" :run-id="run.id" />
  </template>
</template>
