import RunHistory from '../runs/RunHistory.vue'
import ScenarioGeneratePage from '../scenarios/ScenarioGeneratePage.vue'
import RunPage from '../runs/RunPage.vue'
import ScenarioPage from '../scenarios/ScenarioPage.vue'
import { createRouter, createWebHistory } from 'vue-router'
import RendererPlayground from './RendererPlayground.vue'
import PlaygroundDetail from './PlaygroundDetail.vue'
import ProjectPage from '../projects/ProjectPage.vue'
import ProjectDetailPage from '../projects/ProjectDetailPage.vue'
import ProjectFormPage from '../projects/ProjectFormPage.vue'
import NotFoundPage from './NotFoundPage.vue'

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    { path: '/', redirect: '/projects' },
    { path: '/projects', component: ProjectPage },
    { path: '/projects/new', component: ProjectFormPage },
    { path: '/projects/:projectId', component: ProjectDetailPage },
    { path: '/projects/:projectId/edit', component: ProjectFormPage },
    { path: '/projects/:projectId/runs', component: RunHistory },
    { path: '/projects/:projectId/scenarios/generate', component: ScenarioGeneratePage },
    { path: '/projects/:projectId/scenarios/new', component: ScenarioPage, name: 'scenario-new' },
    { path: '/projects/:projectId/scenarios/:scenarioId', component: ScenarioPage, name: 'scenario-detail' },
    { path: '/projects/:projectId/scenarios/:scenarioId/edit', component: ScenarioPage, name: 'scenario-edit' },
    { path: '/runs/:runId', component: RunPage },
    { path: '/playground', component: RendererPlayground },
    { path: '/playground/events/:id', component: PlaygroundDetail },
    { path: '/:pathMatch(.*)*', component: NotFoundPage },
  ],
})
