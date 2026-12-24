import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { rmSync } from 'node:fs'
import { resultsSchema, type Run, type ReporterMessage, type RunCode } from '@proofkit/contracts'
import { storage } from '../shared/storage.ts'
import { parseLines } from './run.ndjson.ts'

const cli = createRequire(import.meta.url).resolve('@playwright/test/cli')
const cwd = fileURLToPath(new URL('../../', import.meta.url))

export function execute(run: Run, directory: string, deadline: number, signal: AbortSignal,
  receive: (message: ReporterMessage) => void = () => {}) {
  const db = storage(directory)
  const env: NodeJS.ProcessEnv = { PROOFKIT_RUN_DIR: directory }
  for (const key of ['PATH', 'HOME', 'TMPDIR', 'TMP', 'TEMP', 'SystemRoot', 'PLAYWRIGHT_BROWSERS_PATH', 'LANG']) {
    if (process.env[key]) env[key] = process.env[key]
  }
  return new Promise<RunCode | undefined>(resolve => {
    const group = process.platform !== 'win32'
    const child = spawn(process.execPath, [cli, 'test', '--config', 'playwright.runner.config.ts'], {
      cwd, env, shell: false, detached: group, stdio: ['ignore', 'pipe', 'ignore'],
    })
    child.stdout.setEncoding('utf8').on('data', parseLines(message => {
      try { receive(message) } catch { stop('RUNNER_ERROR') }
    }))
    let reason: RunCode | undefined
    let escalation: NodeJS.Timeout | undefined
    function terminate(kill: NodeJS.Signals) {
      if (!child.pid) return
      try {
        if (group) process.kill(-child.pid, kill)
        else child.kill(kill)
      } catch { /* already exited */ }
    }
    function stop(cause: RunCode) {
      if (reason) return
      reason = cause
      terminate('SIGTERM')
      escalation = setTimeout(() => terminate('SIGKILL'), 5000)
    }
    const timer = setTimeout(() => stop('RUN_TIMEOUT'), deadline)
    const interrupt = () => stop('INTERRUPTED')
    signal.addEventListener('abort', interrupt, { once: true })
    child.once('error', () => { reason = 'RUNNER_ERROR' })
    child.once('close', code => {
      clearTimeout(timer)
      clearTimeout(escalation)
      signal.removeEventListener('abort', interrupt)
      if (group) terminate('SIGKILL')
      try {
        const results = db.read(resultsSchema, 'steps.json')
        if (results.length !== run.stepResults.length || results.some((s, i) =>
          s.stepId !== run.stepResults[i].stepId || s.action !== run.stepResults[i].action)) {
          throw new Error('Invalid results')
        }
        run.stepResults = results
        const failed = results.findIndex(s => s.status === 'failed')
        if (reason) return resolve(reason)
        if (code === 0 && results.every(s => s.status === 'passed' && s.durationMs !== undefined)) return resolve(undefined)
        if (code === 1 && failed >= 0 && results[failed].error &&
            results.slice(0, failed).every(s => s.status === 'passed') &&
            results.slice(failed + 1).every(s => s.status === 'skipped')) return resolve(results[failed].error)
        resolve('RUNNER_ERROR')
      } catch {
        resolve(reason ?? 'RUNNER_ERROR')
      }
    })
  }).finally(() => {
    rmSync(db.path('steps.json'), { force: true })
    rmSync(db.path('playwright'), { recursive: true, force: true })
  })
}
