<script setup lang="ts">
defineProps<{ message: string }>()
defineEmits<{ retry: [] }>()
</script>
<template>
  <div class="empty">
    <p v-if="!message" role="status">불러오는 중…</p>
    <template v-else>
      <p role="alert">{{ message }}</p>
      <button @click="$emit('retry')">다시 시도</button>
    </template>
  </div>
</template>
