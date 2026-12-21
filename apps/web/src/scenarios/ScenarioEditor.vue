<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { createScenarioSchema, needsTestValue, stepLimit, type Project, type Scenario, type ScenarioInput } from '@proofkit/contracts'
import { failure } from '../shared/http'
import { actions, changeAction, move, row, summary, validate, type Issue } from './scenario.editor'
import { saveScenario } from './scenario.api'
import StepEditor from './StepEditor.vue'
import ScenarioReview from './ScenarioReview.vue'

const props = defineProps<{ project: Project, original?: Scenario, initialDraft?: ScenarioInput, warning?: string }>()
const emit = defineEmits<{ regenerate: [] }>()
function regenerate() {
  if (window.confirm('현재 초안을 버리고 요구사항으로 돌아갈까요?')) emit('regenerate')
}
const router = useRouter()
const initial = props.original ?? props.initialDraft
const title = ref(initial?.title ?? '')
const description = ref(initial?.description ?? '')
const requirements = ref(initial?.requirements ?? '')
const rows = ref((initial?.steps ?? []).map(step => row(structuredClone(step))))
const selected = ref(rows.value[0]?.key)
const index = computed(() => rows.value.findIndex(r => r.key === selected.value))
const current = computed(() => rows.value[index.value])
const input = computed<ScenarioInput>(() => ({
  title: title.value, description: description.value, requirements: requirements.value,
  steps: rows.value.map(r => r.step),
}))
const snapshot = JSON.stringify(input.value)
const saved = ref(false)
const dirty = computed(() => !saved.value && (!!props.initialDraft || JSON.stringify(input.value) !== snapshot))
const pending = computed(() => rows.value.flatMap((row, i) => needsTestValue(row.step) ? [i] : []))
const attempted = ref(false)
const issues = computed(() => attempted.value ? validate(props.project, input.value) : [])
const review = ref<ScenarioInput>()
const problem = ref('')
const busy = ref(false)
const errors = ref<HTMLElement>()
const heading = ref<HTMLElement>()
const back = '/projects/' + props.project.id + (props.original ? '/scenarios/' + props.original.id : '')
const unregister = router.beforeEach((to, from) => {
  if (to.path === from.path || !dirty.value) return true
  return !busy.value && window.confirm('저장하지 않은 변경 사항을 버리고 이동할까요?')
})
function leaving(event: BeforeUnloadEvent) {
  if (dirty.value) {
    event.preventDefault()
    event.returnValue = true
  }
}
window.addEventListener('beforeunload', leaving)
onUnmounted(() => {
  unregister()
  window.removeEventListener('beforeunload', leaving)
})

async function focus(field: string) {
  await nextTick()
  document.getElementById(field)?.focus()
}
function add() {
  if (rows.value.length >= stepLimit) return
  const item = row(changeAction(rows.value.length ? 'click' : 'navigate'))
  rows.value.push(item)
  selected.value = item.key
  focus('action')
}
async function shift(offset: number) {
  move(rows.value, index.value, offset)
  await nextTick()
  document.querySelector('.step-row[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
}
function remove() {
  const i = index.value
  rows.value.splice(i, 1)
  selected.value = rows.value[Math.min(i, rows.value.length - 1)]?.key
  focus(selected.value ? 'action' : 'add-step')
}
function jump(issue: Issue) {
  if (issue.index >= 0) selected.value = rows.value[issue.index].key
  focus(issue.field)
}
async function inspect() {
  attempted.value = true
  if (issues.value.length) {
    await nextTick()
    errors.value?.focus()
    return
  }
  review.value = createScenarioSchema.parse(input.value)
  await nextTick()
  heading.value?.focus()
  window.scrollTo(0, 0)
}
async function save() {
  if (!review.value || busy.value) return
  busy.value = true
  try {
    const result = await saveScenario(props.project.id, review.value, props.original)
    saved.value = true
    await router.replace('/projects/' + props.project.id + '/scenarios/' + result.id)
  } catch (error) {
    problem.value = failure(error).message
  } finally { busy.value = false }
}
</script>

<template>
  <div class="heading">
    <h1 ref="heading" tabindex="-1">{{ review ? '시나리오 검토' : initialDraft ? 'AI 초안 편집' : original ? '시나리오 수정' : '새 시나리오' }}</h1>
    <div v-if="!review" class="actions">
      <RouterLink class="button" :to="back">취소</RouterLink>
      <button class="primary" @click="inspect">검토 및 저장</button>
    </div>
  </div>
  <template v-if="review">
    <h2>{{ review.title }}</h2>
    <ScenarioReview :input="review" />
    <p v-if="problem" role="alert">{{ problem }}</p>
    <div class="actions">
      <button :disabled="busy" @click="review = undefined; problem = ''">편집으로 돌아가기</button>
      <button class="primary" :disabled="busy" @click="save">
        {{ busy ? '저장 중…' : !pending.length && review.steps.some(s => s.action.startsWith('expect')) ? '저장' : '초안 저장' }}
      </button>
    </div>
  </template>
  <template v-else>
    <div v-if="initialDraft" class="draft-note">
      <p>{{ warning }}</p>
      <button @click="regenerate">요구사항 수정</button>
    </div>
    <div v-if="pending.length" class="draft-note">
      <p>실행 전에 테스트 전용 값으로 바꿔 주세요.</p>
      <button v-for="i in pending" :key="rows[i].key" @click="selected = rows[i].key; focus('value')">{{ i + 1 }}단계 입력값</button>
    </div>
    <div v-if="issues.length" ref="errors" tabindex="-1" role="alert" class="issues">
      <strong>{{ issues.length }}개 항목을 확인해 주세요.</strong>
      <button v-for="issue in issues" :key="issue.index + issue.field" @click="jump(issue)">
        {{ issue.index >= 0 ? (issue.index + 1) + '단계 ' : '' }}{{ issue.message }}
      </button>
    </div>
    <div class="sheet scenario-meta">
      <label>시나리오 이름
        <input id="title" v-model="title" maxlength="200" placeholder="예: 이메일로 로그인" :aria-invalid="attempted && !title.trim()">
        <small v-if="attempted && !title.trim()">시나리오 이름을 입력해 주세요.</small>
      </label>
      <label>설명 (선택)<input v-model="description" maxlength="4000"></label>
      <details :open="!!initial?.requirements">
        <summary>요구사항 (선택)</summary>
        <textarea v-model="requirements" aria-label="요구사항" maxlength="4000" rows="3" />
      </details>
    </div>
    <div class="scenario-heading">
      <h2>테스트 단계 {{ rows.length }}개</h2>
      <span v-if="dirty">저장하지 않은 변경 사항</span>
    </div>
    <div class="sheet builder" :style="{ gridTemplateRows: rows.length ? 'repeat(' + rows.length + ', auto) 1fr' : '1fr' }">
      <button v-for="(item, i) in rows" :key="item.key" class="step-row" :style="{ order: i * 2 }"
        :aria-pressed="selected === item.key" @click="selected = item.key">
        <span>{{ String(i + 1).padStart(2, '0') }}</span>
        <span><strong>{{ actions[item.step.action] }}</strong><code>{{ summary(item.step) }}</code></span>
        <small v-if="issues.some(issue => issue.index === i)">오류</small>
      </button>
      <div class="add-step" :style="{ order: rows.length * 2 }">
        <button id="add-step" :disabled="rows.length >= stepLimit" @click="add">단계 추가</button>
        <p v-if="rows.length >= stepLimit">최대 {{ stepLimit }}단계까지 추가할 수 있습니다.</p>
      </div>
      <div class="step-slot" :style="{ order: index * 2 + 1 }">
        <StepEditor v-if="current" :key="current.key" v-model="current.step" :index="index" :total="rows.length"
          :issues="issues.filter(issue => issue.index === index)" @move="shift" @remove="remove" />
        <p v-else>첫 단계를 추가해 테스트할 페이지를 지정하세요.</p>
      </div>
    </div>
  </template>
</template>
