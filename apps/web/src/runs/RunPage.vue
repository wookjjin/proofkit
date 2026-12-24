<script setup lang="ts">
import EvidencePanel from '../evidence/EvidencePanel.vue'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { isActive, runMessages } from '@proofkit/contracts'
import { actions } from '../scenarios/scenario.editor'
import RunProgress from './RunProgress.vue'
import LoadState from '../shared/LoadState.vue'
import RunButton from './RunButton.vue'
import { useRunEvents } from './useRunEvents'

const route = useRoute()
const { run, error, attempt, canRetry, connection, evidence } = useRunEvents(() => route.params.runId)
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
      <RunProgress v-if="isActive(run)" :run="run" :connection="connection" :evidence="evidence" />
      <button v-if="isActive(run) && canRetry" @click="attempt++">상태 다시 불러오기</button>
      <p v-if="run.failureKind && run.error" class="failure">
        <strong>{{ failed >= 0 ? (failed + 1) + '단계 ' : '' }}{{ kinds[run.failureKind] }}</strong>
        {{ runMessages[run.error] }}
      </p>
    </section>
    <h2>테스트 단계 {{ run.stepResults.length }}개</h2>
    <ol class="sheet run-steps">
      <li v-for="(step, i) in run.stepResults" :key="step.stepId" :aria-current="step.status === 'running' ? 'step' : undefined">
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
