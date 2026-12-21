<script setup lang="ts">
import { useRoute } from 'vue-router'
defineProps<{ mode: string }>()
const route = useRoute()
</script>

<template>
  <header class="mast">
    <nav class="wrap" aria-label="기본 메뉴">
      <RouterLink class="brand" to="/projects">
        <svg aria-hidden="true" width="30" height="30" viewBox="0 0 32 32" fill="none">
          <path fill="currentColor" d="M3 3h17a10 10 0 0 1 0 20h-9v6H3z"/>
          <path d="m10 13 4 4 8-9" stroke="var(--paper)" stroke-width="3.2"/>
        </svg>Proofkit
      </RouterLink>
      <RouterLink class="navlink" to="/projects">프로젝트</RouterLink>
      <span class="local">
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/></svg>
        로컬
      </span>
    </nav>
  </header>
  <main class="wrap" :class="{ lab: route.path.startsWith('/playground') }">
    <code v-if="route.path.startsWith('/playground')" data-testid="mode">{{ mode }}</code>
    <RouterView />
  </main>
</template>
