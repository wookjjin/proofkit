<script setup lang="ts">
import { computed, ref } from 'vue'
import { useProjects } from '../projects/useProjects'
import { getProject } from '../projects/project.api'
import LoadState from '../shared/LoadState.vue'
import { listRuns } from './run.api'

const props = defineProps<{ recent?: boolean }>()
const { data, message, retry } = useProjects(async (id, signal) => {
  const history = await listRuns(id, signal)
  const name = props.recent ? '' : (await getProject(id, signal)).name
  return { ...history, id, name }
})
const status = ref('')
const scenario = ref('')
const states = { queued: '준비 중', running: '실행 중', passed: '성공', failed: '실패', cancelled: '취소됨' }
const scenarios = computed(() => {
  const titles = new Map<string, string>()
  for (const r of data.value?.items ?? []) if (!titles.has(r.scenarioId)) titles.set(r.scenarioId, r.scenarioTitle)
  return Array.from(titles, ([id, title]) => ({ id, title }))
})
const rows = computed(() => {
  const items = data.value?.items ?? []
  return props.recent ? items.slice(0, 3) : items.filter(r =>
    (!status.value || status.value === r.status) && (!scenario.value || scenario.value === r.scenarioId))
})
</script>
<template>
  <section class="history">
    <h2 v-if="recent">최근 실행</h2>
    <LoadState v-if="!data" :message="message" @retry="retry" />
    <template v-else>
      <RouterLink v-if="recent" :to="'/projects/' + data.id + '/runs'">실행 이력 전체 보기</RouterLink>
      <template v-else>
        <RouterLink :to="'/projects/' + data.id">{{ data.name }}</RouterLink>
        <div class="heading"><h1>실행 이력</h1><button @click="retry">새로고침</button></div>
        <div v-if="data.items.length" class="history-filters">
          <label>실행 상태<select v-model="status">
            <option value="">전체 상태</option>
            <option v-for="(name, key) in states" :key="key" :value="key">{{ name }}</option>
          </select></label>
          <label>시나리오<select v-model="scenario">
            <option value="">전체 시나리오</option>
            <option v-for="item in scenarios" :key="item.id" :value="item.id">{{ item.title }}</option>
          </select></label>
        </div>
      </template>
      <p v-if="data.unreadable" role="alert">실행 기록 {{ data.unreadable }}개를 읽을 수 없어 목록에서 제외했습니다.</p>
      <p v-if="!data.items.length" class="run-note">아직 실행한 시나리오가 없습니다.</p>
      <p v-else-if="!rows.length" class="run-note">선택한 조건에 맞는 실행이 없습니다.</p>
      <ul v-else class="sheet history-list">
        <li v-for="r in rows" :key="r.id">
          <RouterLink :to="'/runs/' + r.id">
            <span><strong>{{ r.scenarioTitle }}</strong> <small>버전 {{ r.scenarioRevision }}</small></span>
            <b :data-state="r.status">{{ states[r.status] }}</b>
            <span class="totals">성공 {{ r.stepResults.filter(s => s.status === 'passed').length }}
              / 실패 {{ r.stepResults.filter(s => s.status === 'failed').length }}
              / 건너뜀 {{ r.stepResults.filter(s => s.status === 'skipped').length }}</span>
            <span>{{ r.durationMs == null ? '—' : r.durationMs.toLocaleString('ko-KR') + ' ms' }}</span>
            <time :datetime="r.startedAt ?? r.createdAt">{{ new Date(r.startedAt ?? r.createdAt).toLocaleString('ko-KR') }}</time>
          </RouterLink>
        </li>
      </ul>
    </template>
  </section>
</template>
