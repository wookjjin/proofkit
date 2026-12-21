import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'

export function mountApp() {
  createApp(App, { mode: 'vdom' }).use(router).mount('#app')
}
