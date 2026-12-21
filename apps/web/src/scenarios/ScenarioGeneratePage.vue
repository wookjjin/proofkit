<script setup lang="ts">
import { nextTick, ref, shallowRef } from 'vue'
import { generationRequestSchema, generationResultSchema, generationStatusSchema, type GenerationResult } from '@proofkit/contracts'
import { useProjects } from '../projects/useProjects'
import { getProject } from '../projects/project.api'
import { failure, http } from '../shared/http'
import LoadState from '../shared/LoadState.vue'
import ScenarioEditor from './ScenarioEditor.vue'
import LocatorEditor from './LocatorEditor.vue'
import { changeLocator, type Target } from './scenario.editor'

const requirements = ref('')
const hints = ref<{ key: string, description: string, target: Target }[]>([])
const result = shallowRef<GenerationResult>()
const problem = ref('')
const busy = ref(false)
const { data, message, retry } = useProjects(async (id, signal) => {
  requirements.value = problem.value = ''
  hints.value = []
  result.value = undefined
  busy.value = false
  const project = await getProject(id, signal)
  const status = generationStatusSchema.parse(await http('/scenarios/generation-status', { signal }))
  return { project, ...status, signal }
})

async function focus(id: string) {
  await nextTick()
  document.getElementById(id)?.focus()
}
function addHint() {
  const key = crypto.randomUUID()
  hints.value.push({ key, description: '', target: changeLocator('role') })
  focus(key)
}
async function generate() {
  const current = data.value
  if (!current?.configured || busy.value) return
  const request = generationRequestSchema.safeParse({
    requirements: requirements.value, locatorHints: hints.value.map(({ description, target }) => ({ description, target })),
  })
  if (!request.success) {
    problem.value = '요구사항과 추가한 요소 힌트의 빈칸을 채워 주세요.'
    return
  }
  busy.value = true
  problem.value = ''
  try {
    const response = await http('/projects/' + current.project.id + '/scenarios/generate', {
      method: 'POST', body: request.data, timeout: 35000, signal: current.signal,
    })
    if (current.signal.aborted) return
    result.value = generationResultSchema.parse(response)
    await focus('title')
    window.scrollTo(0, 0)
  } catch (error) {
    if (!current.signal.aborted) problem.value = failure(error).message
  } finally {
    if (!current.signal.aborted) busy.value = false
  }
}
</script>
<template>
  <LoadState v-if="!data" :message="message" @retry="retry" />
  <template v-else>
    <RouterLink :to="'/projects/' + data.project.id">{{ data.project.name }}</RouterLink>
    <ScenarioEditor v-if="result" :project="data.project" :initial-draft="result.draft"
      :warning="result.warnings[0].message" @regenerate="result = undefined; focus('requirements')" />
    <div v-else class="narrow">
      <div class="heading"><h1>AI로 시나리오 생성</h1></div>
      <form v-if="data.configured" class="sheet editor" @submit.prevent="generate">
        <fieldset class="step-panel" :disabled="busy">
          <label>요구사항
            <textarea id="requirements" v-model="requirements" maxlength="4000" required rows="5"
              placeholder="/login에서 로그인하면 대시보드 제목이 보인다." />
            <small class="character-count">{{ requirements.length }} / 4000자</small>
          </label>
          <fieldset v-for="(hint, i) in hints" :key="hint.key" class="step-panel hint">
            <legend>요소 힌트 {{ i + 1 }}</legend>
            <label>요소 설명<input :id="hint.key" v-model="hint.description" maxlength="200" placeholder="로그인 제출 버튼" required></label>
            <LocatorEditor v-model="hint.target" :prefix="hint.key" />
            <div><button type="button" @click="hints.splice(i, 1)">힌트 삭제</button></div>
          </fieldset>
          <div><button type="button" :disabled="hints.length >= 20" @click="addHint">요소 힌트 추가 (선택)</button></div>
          <p>요구사항, 요소 힌트, 프로젝트 기본 URL의 경로가 OpenAI로 전송됩니다. 개인정보나 비밀번호, API 키를 입력하지 마세요.</p>
        </fieldset>
        <p v-if="problem" role="alert">{{ problem }}</p>
        <div class="actions">
          <span role="status">{{ busy ? '초안 생성 중…' : '' }}</span>
          <button class="primary" :disabled="busy || !requirements.trim()">초안 생성</button>
        </div>
      </form>
      <div v-else class="sheet editor">
        <p>AI 생성을 사용하려면 서버에 OPENAI_API_KEY와 OPENAI_MODEL을 설정하고 서버를 다시 시작하세요.</p>
        <RouterLink :to="'/projects/' + data.project.id + '/scenarios/new'">직접 시나리오 작성</RouterLink>
      </div>
    </div>
  </template>
</template>
