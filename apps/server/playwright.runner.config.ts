import { defineConfig } from '@playwright/test'
import { join } from 'node:path'

export default defineConfig({
  testDir: './src/runs', testMatch: 'run.spec.ts',
  workers: 1, retries: 0, reporter: './src/runs/run.reporter.ts',
  timeout: 300000, preserveOutput: 'never',
  outputDir: join(process.env.PROOFKIT_RUN_DIR!, 'playwright'),
  use: {
    browserName: 'chromium', headless: true, serviceWorkers: 'block',
    acceptDownloads: false, trace: 'off', screenshot: 'off', video: 'off',
  },
})
