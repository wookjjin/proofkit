import { createVaporApp } from 'vue'
import { RouterLink, RouterView } from 'vue-router/experimental/vapor'
import App from './App.vue'
import { router } from './router'

// vue-tsc sees the ordinary SFC before Vite forces Vapor compilation.
function compiledAsVapor(value: unknown): value is Parameters<typeof createVaporApp>[0] {
  return typeof value === "object" && value !== null && "__vapor" in value && value.__vapor === true
}

export function mountApp() {
  if (!compiledAsVapor(App)) throw new Error("Expected Vapor root")
  const app = createVaporApp(App, { mode: 'vapor' })
  app.use(router)
  app.component('RouterLink', RouterLink)
  app.component('RouterView', RouterView)
  app.mount('#app')
}
