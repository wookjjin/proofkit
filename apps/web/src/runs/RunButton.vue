<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { failure } from '../shared/http'
import { startRun } from './run.api'

const props = defineProps<{ id: string, revision: number, disabled?: boolean, repeat?: boolean }>()
const route = useRoute()
const router = useRouter()
const busy = ref(false)
const error = ref('')
watch(() => props.id, () => { error.value = '' })

async function start() {
  if (busy.value || props.disabled) return
  const from = route.path
  busy.value = true
  error.value = ''
  try {
    const run = await startRun(props.id, props.revision)
    if (route.path === from) await router.push('/runs/' + run.id)
  } catch (cause) {
    error.value = failure(cause).message
  } finally { busy.value = false }
}
</script>
<template>
  <button class="primary" :disabled="busy || disabled" @click="start">
    {{ busy ? '요청 중…' : repeat ? '다시 실행' : '실행' }}
  </button>
  <p v-if="error" role="alert" class="run-error">{{ error }}</p>
</template>
