<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { createProjectSchema, type Project } from '@proofkit/contracts'
import { failure } from '../shared/http'
import { saveProject } from './project.api'

const props = defineProps<{ project: Project | null }>()
const router = useRouter()
const original = props.project
const name = ref(original?.name ?? '')
const url = ref(original?.baseUrl ?? '')
const description = ref(original?.description ?? '')
const timeout = ref(original?.timeoutMs ?? 10000)
const width = ref(original?.viewport.width ?? 1280)
const height = ref(original?.viewport.height ?? 720)
const origins = ref(original?.allowedOrigins.filter(o => o !== new URL(original.baseUrl).origin).join('\n') ?? '')
const advanced = ref<HTMLDetailsElement>()
const form = ref<HTMLFormElement>()
const busy = ref(false)
const message = ref('')
const errors = ref<Record<string, string>>({})

watch(name, () => delete errors.value.name)
watch(url, () => delete errors.value.baseUrl)
watch(timeout, () => delete errors.value.timeoutMs)
watch([width, height], () => delete errors.value.viewport)
watch(origins, () => delete errors.value.allowedOrigins)

async function submit() {
  if (busy.value) return
  message.value = ''
  errors.value = {}
  const parsed = createProjectSchema.safeParse({
    name: name.value, baseUrl: url.value, description: description.value,
    timeoutMs: timeout.value, viewport: { width: width.value, height: height.value },
    allowedOrigins: origins.value.split('\n').map(s => s.trim()).filter(Boolean),
  })
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0])
      errors.value[key] = '입력값을 확인해 주세요.'
      if (advanced.value && ['viewport', 'timeoutMs', 'allowedOrigins'].includes(key)) advanced.value.open = true
    }
    await nextTick()
    form.value?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
    return
  }
  busy.value = true
  try {
    const saved = await saveProject(original?.id ?? '', parsed.data)
    if (form.value?.isConnected) await router.push('/projects/' + saved.id)
  } catch (e) {
    const error = failure(e)
    message.value = error.code === 'CONFLICT' ? '기존 시나리오에서 사용하는 Origin을 추가로 허용해 주세요.' : error.message
    for (const issue of error.details ?? []) errors.value[issue.path.split('.')[0]] = issue.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form ref="form" class="sheet editor" novalidate @submit.prevent="submit">
    <label>프로젝트 이름<input required v-model="name" maxlength="200" placeholder="예: 쇼핑몰 관리자" :aria-invalid="!!errors.name">
      <small v-if="errors.name">프로젝트 이름을 입력해 주세요.</small>
    </label>
    <label>기본 URL<input type="url" required v-model="url" aria-describedby="url-help" placeholder="http://localhost:3000" :aria-invalid="!!errors.baseUrl">
      <small id="url-help" v-if="errors.baseUrl">http:// 또는 https://로 시작하는 앱 주소를 입력해 주세요.</small>
    </label>
    <label>설명 (선택)<textarea rows="2" maxlength="4000" v-model="description" /></label>
    <details ref="advanced">
      <summary>고급 설정</summary>
      <div class="numbers">
        <label>시간 제한 (ms)<input type="number" v-model.number="timeout" :aria-invalid="!!errors.timeoutMs"></label>
        <label>너비 (px)<input type="number" v-model.number="width" :aria-invalid="!!errors.viewport"></label>
        <label>높이 (px)<input type="number" v-model.number="height" :aria-invalid="!!errors.viewport"></label>
      </div>
      <small v-if="errors.timeoutMs || errors.viewport">시간은 1~120000ms, 너비와 높이는 1~8192px 사이의 정수로 입력해 주세요.</small>
      <label>추가 허용 Origin<textarea rows="2" placeholder="https://assets.example.test" v-model="origins" :aria-invalid="!!errors.allowedOrigins" /></label>
      <p>기본 URL의 Origin은 자동으로 포함됩니다. 추가 주소는 경로 없이 한 줄에 하나씩 입력하세요.</p>
      <small v-if="errors.allowedOrigins">추가 주소의 형식과 개수를 확인해 주세요.</small>
    </details>
    <p v-if="message" role="alert">{{ message }}</p>
    <div class="actions">
      <RouterLink class="button" :to="original ? '/projects/' + original.id : '/projects'">취소</RouterLink>
      <button class="primary" :disabled="busy">{{ busy ? '저장 중…' : original ? '변경 저장' : '프로젝트 생성' }}</button>
    </div>
  </form>
</template>
