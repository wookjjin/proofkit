<script setup lang="ts">
import { locators, changeLocator, type Target, type Issue } from './scenario.editor'

const props = withDefaults(defineProps<{ issues?: Issue[], prefix?: string }>(), { prefix: '' })
const target = defineModel<Target>({ required: true })
function error(field: string) {
  return props.issues?.find(issue => issue.field === field)?.message
}
function locatorChanged(event: Event) {
  target.value = changeLocator((event.target as HTMLSelectElement).value as Target['by'])
}
</script>
<template>
  <label>요소 찾기
    <select :value="target.by" @change="locatorChanged">
      <option v-for="(label, key) in locators" :key="key" :value="key">{{ label }} ({{ key }})</option>
    </select>
  </label>
  <label v-if="target.by === 'role'">역할
    <input :id="prefix + 'target-role'" v-model="target.role" placeholder="button" :aria-invalid="!!error('target-role')">
    <small v-if="error('target-role')">{{ error('target-role') }}</small>
  </label>
  <label>{{ target.by === 'role' ? '접근 가능한 이름' : '대상' }}
    <input :id="prefix + 'target-value'" v-model="target.value" :aria-invalid="!!error('target-value')" maxlength="2048">
    <small v-if="error('target-value')">{{ error('target-value') }}</small>
  </label>
</template>
