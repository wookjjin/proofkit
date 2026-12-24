<script setup lang="ts">
import RunHistory from '../runs/RunHistory.vue'
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useProjects } from './useProjects'
import { checkProject, deleteProject, getProject } from './project.api'
import { listScenarios } from '../scenarios/scenario.api'
import ScenarioList from '../scenarios/ScenarioList.vue'
import LoadState from '../shared/LoadState.vue'
import { failure } from '../shared/http'

const router = useRouter()
const { data, message, retry } = useProjects(async (id, signal) => {
  const project = await getProject(id, signal)
  const items = await listScenarios(id, signal)
  return { project, items, signal }
})
const dialog = ref<HTMLDialogElement>()
const checking = ref(false)
const deleting = ref(false)
const result = ref('')
const problem = ref('')
watch(data, () => {
  result.value = problem.value = ''
  checking.value = deleting.value = false
})
async function check() {
  const current = data.value
  if (!current || checking.value) return
  checking.value = true
  result.value = ''
  try {
    const status = await checkProject(current.project.id, current.signal)
    if (current.signal.aborted) return
    result.value = status.reachable
      ? '응답 수신 (HTTP ' + status.statusCode + ', ' + status.durationMs + 'ms)'
      : status.reason === 'timeout' ? '연결 시간이 초과되었습니다.' : '서버에 연결할 수 없습니다.'
  } catch (error) {
    if (!current.signal.aborted) result.value = failure(error).message
  } finally {
    if (!current.signal.aborted) checking.value = false
  }
}
async function remove() {
  const current = data.value
  if (!current || deleting.value) return
  deleting.value = true
  try {
    await deleteProject(current.project.id)
    if (!current.signal.aborted) await router.push('/projects')
  } catch (error) {
    if (current.signal.aborted) return
    const cause = failure(error)
    problem.value = cause.code === 'CONFLICT' ? '시나리오나 실행 기록이 남아 있어 삭제할 수 없습니다.' : cause.message
    dialog.value?.close()
  } finally {
    if (!current.signal.aborted) deleting.value = false
  }
}
</script>

<template>
  <RouterLink to="/projects">프로젝트 목록</RouterLink>
  <LoadState v-if="!data" :message="message" @retry="retry" />
  <template v-else>
    <div class="heading">
      <h1>{{ data.project.name }}</h1>
      <div class="actions">
        <RouterLink class="button" :to="'/projects/' + data.project.id + '/edit'">수정</RouterLink>
        <button class="danger" @click="dialog?.showModal()">삭제</button>
      </div>
    </div>
    <p v-if="data.project.description" class="description">{{ data.project.description }}</p>
    <p v-if="problem" role="alert">{{ problem }}</p>
    <dl class="sheet settings">
      <dt>기본 URL</dt><dd><code>{{ data.project.baseUrl }}</code></dd>
      <dt>허용 Origin</dt><dd><code v-for="origin in data.project.allowedOrigins" :key="origin">{{ origin }}</code></dd>
      <dt>시간 제한</dt><dd>{{ data.project.timeoutMs }} ms</dd>
      <dt>화면 크기</dt><dd>{{ data.project.viewport.width }} × {{ data.project.viewport.height }} px</dd>
      <dt>최근 수정</dt><dd>{{ new Date(data.project.updatedAt).toLocaleString('ko-KR') }}</dd>
      <dd class="connection">
        <button :disabled="checking" @click="check">{{ checking ? '확인 중…' : '연결 확인' }}</button>
        <span role="status">{{ result }}</span>
      </dd>
    </dl>
    <ScenarioList :project-id="data.project.id" :items="data.items" />
    <RunHistory recent />
    <dialog ref="dialog" aria-labelledby="delete-title">
      <h2 id="delete-title">프로젝트를 삭제할까요?</h2>
      <p>‘{{ data.project.name }}’ 프로젝트를 삭제하면 복구할 수 없습니다.</p>
      <div class="actions">
        <button autofocus :disabled="deleting" @click="dialog?.close()">취소</button>
        <button class="destructive" :disabled="deleting" @click="remove">프로젝트 삭제</button>
      </div>
    </dialog>
  </template>
</template>
