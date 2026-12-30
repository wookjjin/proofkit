<script setup lang="ts">
import AnalysisPanel from '../analysis/AnalysisPanel.vue'
import { referenceTarget, type ReferenceTarget } from '../analysis/analysis.references'
import ReportExport from '../reports/ReportExport.vue'
import { getProject } from '../projects/project.api'
import EvidencePanel from '../evidence/EvidencePanel.vue'
import { getScenario } from '../scenarios/scenario.api'
import { failure } from '../shared/http'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { isActive, runMessages } from '@proofkit/contracts'
import { actions } from '../scenarios/scenario.editor'
import RunProgress from './RunProgress.vue'
import LoadState from '../shared/LoadState.vue'
import RunButton from './RunButton.vue'
import { useRunEvents } from './useRunEvents'

const route = useRoute()
const { run, error, attempt, canRetry, connection, evidence } = useRunEvents(() => route.params.runId)
const target = ref<ReferenceTarget>()
const missing = ref(false)
watch(() => run.value?.id, () => { target.value = undefined; missing.value = false })
function locate(id: string) {
  const next = referenceTarget(id)
  missing.value = !next
  target.value = next
  if (next?.type === 'step') {
    const row = document.getElementById('run-step-' + next.index)
    missing.value = !row
    row?.focus()
  }
}
const original = ref<'checking' | 'same' | 'changed' | 'deleted' | 'unknown'>('checking')
watch(() => run.value && !isActive(run.value) ? run.value : undefined, async (result, _, cleanup) => {
  original.value = 'checking'
  if (!result) return
  const controller = new AbortController()
  cleanup(() => controller.abort())
  try {
    const current = await getScenario(result.scenarioId, controller.signal)
    if (!controller.signal.aborted) original.value = current.revision === result.scenarioRevision ? 'same' : 'changed'
  } catch (cause) {
    if (!controller.signal.aborted) original.value = failure(cause).code === 'NOT_FOUND' ? 'deleted' : 'unknown'
  }
})
const projectName = ref('')
watch(() => run.value?.projectId, async (id, _, cleanup) => {
  projectName.value = ''
  if (!id) return
  const controller = new AbortController()
  cleanup(() => controller.abort())
  const project = await getProject(id, controller.signal).catch(() => undefined)
  if (!controller.signal.aborted && project) projectName.value = project.name
})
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
    <div class="run-links">
      <RouterLink :to="'/projects/' + run.projectId">{{ projectName || '프로젝트로 돌아가기' }}</RouterLink>
      <RouterLink :to="'/projects/' + run.projectId + '/runs'">실행 이력</RouterLink>
    </div>
    <div class="heading">
      <h1>{{ run.scenarioTitle }}</h1>
      <div class="actions run-actions">
        <RouterLink v-if="original !== 'deleted'" class="button" :to="scenario">{{ original === 'changed' ? '최신 버전 검토' : '시나리오 확인' }}</RouterLink>
        <ReportExport v-if="!isActive(run)" :key="run.id" :run-id="run.id" />
        <RunButton v-if="!isActive(run) && original === 'same'" :id="run.scenarioId" :revision="run.scenarioRevision" repeat />
      </div>
    </div>
    <section class="sheet run-summary">
      <h2 role="status" aria-atomic="true" :data-state="run.status">실행 결과 / {{ labels[run.status] }}</h2>
      <p>버전 {{ run.scenarioRevision }} / Chromium <time :datetime="run.startedAt ?? run.createdAt">{{ new Date(run.startedAt ?? run.createdAt).toLocaleString('ko-KR') }}</time></p>
      <p v-if="run.durationMs != null">전체 소요 시간 {{ time(run.durationMs) }} <time v-if="run.completedAt" :datetime="run.completedAt">종료 {{ new Date(run.completedAt).toLocaleString('ko-KR') }}</time></p>
      <p>실행 ID <code>{{ run.id }}</code></p>
      <p v-if="original === 'changed'">실행 후 시나리오가 변경됐습니다. 최신 버전을 검토한 뒤 실행해 주세요.</p>
      <p v-if="original === 'deleted'">원본 시나리오가 삭제됐습니다. 이 실행의 결과와 증거는 계속 확인할 수 있습니다.</p>
      <p v-if="original === 'unknown'" role="alert">원본을 불러오지 못했습니다. 시나리오 확인에서 최신 내용을 확인해 주세요.</p>
      <RunProgress v-if="isActive(run)" :run="run" :connection="connection" :evidence="evidence" />
      <button v-if="isActive(run) && canRetry" @click="attempt++">상태 다시 불러오기</button>
      <p v-if="run.failureKind && run.error" class="failure">
        <strong>{{ failed >= 0 ? (failed + 1) + '단계 ' : '' }}{{ kinds[run.failureKind] }}</strong>
        {{ runMessages[run.error] }}
      </p>
    </section>
    <AnalysisPanel v-if="run.status === 'failed'" :key="run.id" :run-id="run.id" @locate="locate" />
    <p v-if="missing" role="alert">이 실행에서 해당 근거를 찾지 못했습니다.</p>
    <h2>테스트 단계 {{ run.stepResults.length }}개</h2>
    <ol class="sheet run-steps">
      <li v-for="(step, i) in run.stepResults" :key="step.stepId" :id="'run-step-' + (i + 1)" tabindex="-1" :aria-current="step.status === 'running' ? 'step' : undefined">
        <span>{{ i + 1 }}</span>
        <strong>{{ actions[step.action] }}</strong>
        <span :data-state="step.status">{{ labels[step.status] }}</span>
        <span>{{ time(step.durationMs) }}</span>
      </li>
    </ol>
    <p class="run-note">검증 단계가 모두 통과해야 성공으로 판정합니다. 콘솔·페이지·네트워크 오류만으로 테스트가 실패하지 않습니다.</p>
    <EvidencePanel v-if="!isActive(run)" :key="'evidence-' + run.id" :target="target" @missing="missing = true" :run-id="run.id" :steps="run.stepResults" />
  </template>
</template>
