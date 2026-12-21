<script setup lang="ts">
import { useRoute } from 'vue-router'
const route = useRoute()
</script>

<template>
  <h1>이벤트 {{ route.params.id }}</h1>
  <RouterLink to="/playground">돌아가기</RouterLink>
</template>
