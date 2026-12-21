<script setup lang="ts">
import { computed } from 'vue'
import { needsTestValue, type ScenarioInput } from '@proofkit/contracts'
import { actions, preview, summary } from './scenario.editor'

const props = defineProps<{ input: ScenarioInput }>()
const checks = computed(() => props.input.steps.filter(step => step.action.startsWith('expect')).length)
</script>
<template>
  <div class="review">
    <p v-if="input.description">{{ input.description }}</p>
    <p v-if="input.requirements">요구사항 / {{ input.requirements }}</p>
    <h2>테스트 {{ input.steps.length }}단계 / 검증 {{ checks }}개</h2>
    <p v-if="!checks">초안으로 저장할 수 있습니다. 실행하려면 검증 단계를 추가해 주세요.</p>
    <p v-if="input.steps.some(needsTestValue)">실행하려면 임시 입력값을 테스트 전용 값으로 바꿔 주세요.</p>
    <ol v-if="input.steps.length" class="sheet">
      <li v-for="(step, i) in input.steps" :key="step.id ?? i">
        <span>{{ i + 1 }}</span><strong>{{ actions[step.action] }}</strong>
        <code>{{ summary(step) }}</code>
        <span v-if="step.action === 'expectText'">정확히 일치 / {{ step.value }}</span>
        <span v-if="step.action === 'fill' || step.action === 'selectOption'">입력값 숨김</span>
      </li>
    </ol>
    <details>
      <summary>JSON 미리보기</summary>
      <p>입력값, 옵션 값, URL 쿼리와 해시는 가려서 표시합니다.</p>
      <pre>{{ preview(input) }}</pre>
    </details>
  </div>
</template>
