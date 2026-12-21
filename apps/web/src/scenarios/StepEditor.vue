<script setup lang="ts">
import type { StepInput } from '@proofkit/contracts'
import { actions, locators, changeAction, changeLocator, type Action, type Target, type Issue } from './scenario.editor'

const props = defineProps<{ index: number, total: number, issues: Issue[] }>()
const step = defineModel<StepInput>({ required: true })
defineEmits<{ move: [number], remove: [] }>()
function error(field: string) {
  return props.issues.find(issue => issue.field === field)?.message
}
function actionChanged(event: Event) {
  step.value = changeAction((event.target as HTMLSelectElement).value as Action, step.value)
}
function locatorChanged(event: Event) {
  if ('target' in step.value) step.value.target = changeLocator((event.target as HTMLSelectElement).value as Target['by'])
}
</script>
<template>
  <div class="step-panel">
    <h3>{{ index + 1 }}단계 설정</h3>
    <label>동작
      <select id="action" :value="step.action" @change="actionChanged">
        <option v-for="(label, key) in actions" :key="key" :value="key">{{ label }} ({{ key }})</option>
      </select>
    </label>
    <label v-if="step.action === 'navigate'">이동 URL
      <input id="url" v-model="step.url" placeholder="/login" :aria-invalid="!!error('url')">
      <small v-if="error('url')">{{ error('url') }}</small>
    </label>
    <template v-if="'target' in step">
      <label>요소 찾기
        <select :value="step.target.by" @change="locatorChanged">
          <option v-for="(label, key) in locators" :key="key" :value="key">{{ label }} ({{ key }})</option>
        </select>
      </label>
      <label v-if="step.target.by === 'role'">역할
        <input id="target-role" v-model="step.target.role" placeholder="button" :aria-invalid="!!error('target-role')">
        <small v-if="error('target-role')">{{ error('target-role') }}</small>
      </label>
      <label>{{ step.target.by === 'role' ? '접근 가능한 이름' : '대상' }}
        <input id="target-value" v-model="step.target.value" :aria-invalid="!!error('target-value')" maxlength="2048">
        <small v-if="error('target-value')">{{ error('target-value') }}</small>
      </label>
    </template>
    <label v-if="'value' in step">
      {{ step.action === 'expectUrl' ? '예상 URL' : step.action === 'expectText' ? '예상 텍스트 (정확히 일치)' : step.action === 'fill' ? '입력값' : '옵션 값' }}
      <input id="value" v-model="step.value" :aria-invalid="!!error('value')" autocomplete="off">
      <small v-if="error('value')">{{ error('value') }}</small>
    </label>
    <p v-if="step.action === 'fill'">입력값은 로컬 파일에 그대로 저장됩니다. 테스트 전용 값만 사용하세요.</p>
    <div class="actions">
      <button type="button" :disabled="index === 0" @click="$emit('move', -1)">위로</button>
      <button type="button" :disabled="index === total - 1" @click="$emit('move', 1)">아래로</button>
      <button type="button" class="danger" @click="$emit('remove')">단계 삭제</button>
    </div>
  </div>
</template>
