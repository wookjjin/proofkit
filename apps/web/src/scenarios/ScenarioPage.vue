<script setup lang="ts">
import { runnableSchema } from '@proofkit/contracts'
import RunButton from '../runs/RunButton.vue'
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { idSchema } from '@proofkit/contracts'
import LoadState from '../shared/LoadState.vue'
import { failure } from '../shared/http'
import { useProjects } from '../projects/useProjects'
import { getProject } from '../projects/project.api'
import { getScenario, deleteScenario } from './scenario.api'
import ScenarioEditor from './ScenarioEditor.vue'
import ScenarioReview from './ScenarioReview.vue'

const route = useRoute()
const router = useRouter()
const dialog = ref<HTMLDialogElement>()
const problem = ref('')
const busy = ref(false)
const { data, message, retry } = useProjects(async (id, signal) => {
  problem.value = ''
  const scenarioId = String(route.params.scenarioId ?? '')
  const project = await getProject(id, signal)
  const item = idSchema.safeParse(scenarioId).success ? await getScenario(scenarioId, signal) : undefined
  return { project, item, signal, invalid: !!scenarioId && item?.projectId !== project.id }
})

async function remove() {
  const current = data.value
  if (!current?.item || current.invalid || busy.value) return
  busy.value = true
  try {
    await deleteScenario(current.item)
    if (!current.signal.aborted) await router.replace('/projects/' + current.project.id)
  } catch (error) {
    if (!current.signal.aborted) {
      problem.value = failure(error).message
      dialog.value?.close()
    }
  } finally { busy.value = false }
}
</script>
<template>
  <LoadState v-if="!data" :message="message" @retry="retry" />
  <p v-else-if="data.invalid" role="alert">이 프로젝트에서 시나리오를 찾을 수 없습니다.</p>
  <template v-else>
    <RouterLink :to="'/projects/' + data.project.id">{{ data.project.name }}</RouterLink>
    <template v-if="route.name === 'scenario-detail' && data.item">
      <div class="heading">
        <h1>{{ data.item.title }}</h1>
        <div class="actions run-actions">
          <RouterLink class="button" :to="route.path + '/edit'">수정</RouterLink>
          <button class="danger" @click="dialog?.showModal()">삭제</button>
          <RunButton :id="data.item.id" :revision="data.item.revision" :disabled="!runnableSchema.safeParse(data.item).success" />
        </div>
      </div>
      <p>버전 {{ data.item.revision }} / {{ new Date(data.item.updatedAt).toLocaleString('ko-KR') }}</p>
      <p v-if="problem" role="alert">{{ problem }}</p>
      <ScenarioReview :input="data.item" />
      <dialog ref="dialog" aria-labelledby="delete-title">
        <h2 id="delete-title">시나리오를 삭제할까요?</h2>
        <p>‘{{ data.item.title }}’ 시나리오는 삭제 후 복구할 수 없습니다.</p>
        <div class="actions run-actions">
          <button autofocus @click="dialog?.close()">취소</button>
          <button class="destructive" :disabled="busy" @click="remove">시나리오 삭제</button>
        </div>
      </dialog>
    </template>
    <ScenarioEditor v-else :project="data.project" :original="data.item" />
  </template>
</template>
