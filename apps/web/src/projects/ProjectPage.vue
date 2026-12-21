<script setup lang="ts">
import { computed, ref } from 'vue'
import { useProjects } from './useProjects'
import { listProjects } from './project.api'
import LoadState from '../shared/LoadState.vue'

const { data, message, retry } = useProjects((_, signal) => listProjects(signal))
const query = ref('')
const filtered = computed(() => data.value?.filter(p =>
  [p.name, p.baseUrl].some(s => s.toLowerCase().includes(query.value.trim().toLowerCase()))))
</script>

<template>
  <div class="heading">
    <h1>프로젝트</h1>
    <RouterLink v-if="data?.length" class="button primary" to="/projects/new">
      <span aria-hidden="true" class="plus">+</span> 새 프로젝트
    </RouterLink>
  </div>
  <LoadState v-if="!data" :message="message" @retry="retry" />
  <div v-else-if="!data.length" class="empty sheet">
    <svg aria-hidden="true" width="144" height="112" viewBox="0 0 144 112" fill="none" stroke-width="2" stroke-linejoin="round">
      <path d="M17 82V30q0-6 6-6h32l10 10h54q6 0 6 6v42z" fill="var(--tint)" stroke="currentColor"/>
      <g transform="rotate(8 84 50)">
        <rect x="49" y="10" width="60" height="76" rx="5" fill="var(--paper)" stroke="currentColor"/>
        <path d="m60 26 4 4 7-8m-11 20 4 4 7-8M77 27h21M77 43h21" stroke="currentColor"/>
      </g>
      <path d="M10 57q-1-5 5-5h114q6 0 5 5l-9 35q-1 4-6 4H25q-5 0-6-4z" fill="currentColor"/>
      <path d="M60 65h24" stroke="var(--paper)" stroke-linecap="round" stroke-width="4"/>
    </svg>
    <h2>첫 프로젝트를 만들어 보세요</h2>
    <p>테스트할 앱의 이름과 기본 URL만 있으면 시작할 수 있습니다.</p>
    <RouterLink class="button primary" to="/projects/new"><span aria-hidden="true" class="plus">+</span> 새 프로젝트</RouterLink>
  </div>
  <template v-else>
    <div class="tools">
      <span>전체 {{ data.length }}개</span>
      <input type="search" v-model="query" aria-label="프로젝트 검색" placeholder="이름 또는 URL 검색">
    </div>
    <div class="sheet">
      <div class="record labels"><span>프로젝트 이름</span><span>기본 URL</span><span>최근 수정</span></div>
      <RouterLink v-for="item in filtered" :key="item.id" class="record" :to="'/projects/' + item.id">
        <strong>{{ item.name }}</strong><code>{{ item.baseUrl }}</code>
        <time :datetime="item.updatedAt">{{ new Date(item.updatedAt).toLocaleDateString('ko-KR') }}</time>
      </RouterLink>
      <div v-if="!filtered?.length" class="empty"><p>일치하는 프로젝트가 없습니다.</p><button @click="query = ''">검색 초기화</button></div>
    </div>
  </template>
</template>
