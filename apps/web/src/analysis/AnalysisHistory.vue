<script setup lang="ts">
import type { AnalysisRecord } from '@proofkit/contracts'
defineProps<{ items: AnalysisRecord[] }>()
const selected = defineModel<string>({ required: true })
</script>
<template>
  <label>분석 기록
    <select v-model="selected">
      <option v-for="(record, i) in items" :key="record.id" :value="record.id">
        {{ i === 0 ? '최신' : items.length - i + '회차' }} · {{ new Date(record.createdAt).toLocaleString('ko-KR') }}
      </option>
    </select>
  </label>
</template>
