<script setup lang="ts">
import { computed } from 'vue'
import type { AnalysisRecord } from '@proofkit/contracts'
import { referenceTarget } from './analysis.references'
const props = defineProps<{ record: AnalysisRecord }>()
defineEmits<{ locate: [id: string] }>()
const result = computed(() => props.record.result)
const causes = computed(() => result.value.causes.map(cause => ({
  description: cause.description,
  references: cause.evidenceRefs.map(id => ({ id, label: referenceTarget(id)?.label })),
})))
const category = {
  locator: '요소 식별', assertion: '기대값 검증', timing: '실행 시점', navigation: '페이지 이동',
  network: '네트워크', application: '애플리케이션', configuration: '설정', infrastructure: '실행 환경', unknown: '근거 부족',
}
const levels = { low: '낮음', medium: '중간', high: '높음' }
</script>
<template>
  <article class="analysis-result">
    <p>{{ record.model === 'mock-analysis-model' ? '모의 응답' : record.model }} · {{ new Date(record.createdAt).toLocaleString('ko-KR') }}</p>
    <p>AI의 추정이며 실행 판정에는 영향을 주지 않습니다.</p>
    <strong>{{ result.summary }}</strong>
    <p>{{ category[result.category] }} · 신뢰도 {{ levels[result.confidence] }}</p>
    <h3 v-if="result.causes.length">가능한 원인</h3>
    <ol>
      <li v-for="(cause, i) in causes" :key="i">
        {{ cause.description }}
        <div class="analysis-links">
          <template v-for="item in cause.references" :key="item.id">
            <button v-if="item.label" @click="$emit('locate', item.id)">{{ item.label }}</button>
            <span v-else>근거 확인 불가</span>
          </template>
        </div>
      </li>
    </ol>
    <h3 v-if="result.suggestions.length">권장 확인 사항</h3>
    <p v-for="(item, i) in result.suggestions" :key="i">{{ levels[item.priority] }} · {{ item.description }}</p>
    <h3 v-if="result.limitations.length">분석의 한계</h3>
    <p v-for="(line, i) in result.limitations" :key="i">{{ line }}</p>
    <p class="run-note">화면 캡처와 Trace는 로컬 참고 자료이며 분석에 포함되지 않습니다.</p>
  </article>
</template>
