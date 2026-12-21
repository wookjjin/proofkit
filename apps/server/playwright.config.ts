import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './src/runs',
  testMatch: 'manual.spike.spec.ts',
  timeout: 15000,
  use: { browserName: 'chromium', serviceWorkers: 'block' },
})
