import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import * as compiler from '@vue/compiler-sfc'
import tailwind from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  if (mode !== 'vapor' && mode !== 'vdom') throw new Error('Unknown renderer: ' + mode)
  const renderer = new URL('./src/app/renderer.' + mode + '.ts', import.meta.url)
  const proxy = {
    '/api': {
      target: 'http://127.0.0.1:' + (process.env.PROOFKIT_API_PORT ?? '3100'),
      changeOrigin: false,
    },
  }
  return {
    plugins: [vue({ compiler, features: { vapor: mode === 'vapor' } }), tailwind()],
    resolve: { alias: { '@proofkit/renderer': fileURLToPath(renderer) } },
    cacheDir: 'node_modules/.vite/' + mode + (process.env.PROOFKIT_API_PORT ?? ''),
    build: { outDir: 'dist/' + mode },
    server: { host: '127.0.0.1', strictPort: true, proxy },
    preview: { host: '127.0.0.1', strictPort: true, proxy },
  }
})
