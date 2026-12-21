import { defineConfig } from '@playwright/test'

export function smokeConfig(stage: "dev" | "preview") {
  const preview = stage === "preview"
  const targets = ['vapor', 'vdom'].map((mode, index) => {
    const port = (preview ? 14173 : 15173) + index
    const api = port + 2000
    const url = 'http://127.0.0.1:' + port
    return {
      project: { name: stage + '-' + mode, use: { baseURL: url } },
      backend: {
        command: 'node ../server/src/projects/test-server.ts ' + api,
        url: 'http://127.0.0.1:' + api + '/health',
        gracefulShutdown: { signal: 'SIGTERM' as const, timeout: 3000 },
      },
      server: {
        env: { PROOFKIT_API_PORT: String(api) },
        command: `vite ${preview ? 'preview' : ''} --mode ${mode} --port ${port}`,
        url,
        reuseExistingServer: false,
      },
    }
  })

  return defineConfig({
    testDir: './tests',
    projects: targets.map(t => t.project),
    webServer: targets.flatMap(t => [t.backend, t.server]),
    use: { browserName: 'chromium' },
  })
}

export default smokeConfig("dev")
