<script setup lang="ts">
defineProps<{ count: number }>()
defineEmits<{ increment: [] }>()
</script>

<template>
  <button @click="$emit('increment')"><slot /> · {{ count }}</button>
</template>
