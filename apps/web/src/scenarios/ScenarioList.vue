<script setup lang="ts">
import { runnableSchema, type Scenario } from '@proofkit/contracts'
defineProps<{ items: Scenario[], projectId: string }>()
</script>
<template>
  <div class="scenario-heading">
    <h2>시나리오 {{ items.length }}개</h2>
    <div class="actions">
      <RouterLink class="button" :to="'/projects/' + projectId + '/scenarios/generate'">AI로 생성</RouterLink>
      <RouterLink class="button primary" :to="'/projects/' + projectId + '/scenarios/new'">새 시나리오</RouterLink>
    </div>
  </div>
  <div class="sheet">
    <p class="empty" v-if="!items.length">이 프로젝트에 저장된 시나리오가 없습니다.</p>
    <RouterLink v-for="item in items" :key="item.id" class="record scenario-link"
     :to="'/projects/' + projectId + '/scenarios/' + item.id">
      <div><strong>{{ item.title }}</strong><p v-if="item.description">{{ item.description }}</p></div>
      <span>{{ runnableSchema.safeParse(item).success ? '' : '초안 / ' }}{{ item.steps.length }}단계 / 버전 {{ item.revision }}</span>
      <time :datetime="item.updatedAt">{{ new Date(item.updatedAt).toLocaleDateString('ko-KR') }}</time>
    </RouterLink>
  </div>
</template>
