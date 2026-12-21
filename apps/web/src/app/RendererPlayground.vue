<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PlaygroundChild from './PlaygroundChild.vue'

const router = useRouter()
const count = ref(0)
const twice = computed(() => count.value * 2)
const visible = ref(true)
const input = ref<HTMLInputElement>()
const name = ref('')
const saved = ref('')
const outer = ref(0)
const inner = ref(0)
const rows = ref(Array.from({ length: 1000 }, (_, i) => ({ id: i + 1, changed: false })))

function focusInput() {
  input.value?.focus()
}

function respond() { window.dispatchEvent(new Event('proofkit:active')) }
onMounted(() => window.addEventListener('proofkit:probe', respond))
onUnmounted(() => window.removeEventListener('proofkit:probe', respond))
</script>

<template>
  <h1>브라우저 동작 확인</h1>
  <section>
    <PlaygroundChild :count="count" @increment="count++">증가</PlaygroundChild>
    <button @click="visible = !visible">결과 전환</button>
    <span v-if="visible">두 배 {{ twice }}</span>
  </section>
  <form @submit.prevent="saved = name">
    <input ref="input" v-model="name" aria-label="이름" placeholder="이름">
    <button type="button" @click="focusInput">입력란 선택</button>
    <button>저장</button>
    <output>{{ saved }}</output>
  </form>
  <section @click="outer++">
    <button @click.stop="inner++">전파 중단</button>
    <button>전파 허용</button>
    <span>내부 {{ inner }} / 외부 {{ outer }}</span>
  </section>
  <section>
    <RouterLink to="/playground/events/42">링크 이동</RouterLink>
    <button @click="router.push('/playground/events/7')">코드 이동</button>
  </section>
  <h2>이벤트 · {{ rows.length }}</h2>
  <section>
    <button @click="rows[1].changed = true">두 번째 수정</button>
    <button @click="rows.push({ id: rows.length + 1, changed: false })">추가</button>
    <button @click="rows.reverse()">역순</button>
  </section>
  <ol class="max-h-72 divide-y divide-slate-200 overflow-auto rounded-lg bg-white font-mono">
    <li v-for="row in rows" :key="row.id" class="px-4 py-2">
      #{{ row.id }} · {{ row.changed ? '수정' : '대기' }}
    </li>
  </ol>
</template>
