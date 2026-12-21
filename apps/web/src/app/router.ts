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
    { path: '/playground', component: RendererPlayground },
    { path: '/playground/events/:id', component: PlaygroundDetail },
    { path: '/:pathMatch(.*)*', component: NotFoundPage },
  ],
})
