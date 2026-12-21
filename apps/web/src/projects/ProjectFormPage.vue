<script setup lang="ts">
import { getProject } from './project.api'
import { useProjects } from './useProjects'
import ProjectForm from './ProjectForm.vue'
import LoadState from '../shared/LoadState.vue'

const { data, message, retry } = useProjects(async (id, signal) => id ? getProject(id, signal) : null)
</script>
<template>
  <div class="narrow">
    <RouterLink to="/projects">프로젝트 목록</RouterLink>
    <LoadState v-if="data === undefined" :message="message" @retry="retry" />
    <template v-else>
      <h1>{{ data ? '프로젝트 수정' : '새 프로젝트' }}</h1>
      <ProjectForm :project="data" />
    </template>
  </div>
</template>
