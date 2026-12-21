import { expect, type Page } from '@playwright/test'
import type { Project, RunCode, StepInput } from '@proofkit/contracts'
import { locate } from './run.locator.ts'

export async function perform(page: Page, project: Project, step: StepInput) {
  const timeout = project.timeoutMs
  switch (step.action) {
    case 'navigate':
      await page.goto(new URL(step.url, project.baseUrl).href, { waitUntil: 'domcontentloaded', timeout })
      return
    case 'expectUrl':
      await expect(page).toHaveURL(new URL(step.value, project.baseUrl).href, { timeout })
      return
    case 'click': return locate(page, step.target).click({ timeout })
    case 'check': return locate(page, step.target).check({ timeout })
    case 'fill': return locate(page, step.target).fill(step.value, { timeout })
    case 'selectOption': return locate(page, step.target).selectOption({ value: step.value }, { timeout })
    case 'expectVisible': return expect(locate(page, step.target)).toBeVisible({ timeout })
    case 'expectText': return expect(locate(page, step.target)).toHaveText(step.value, { timeout })
  }
}

export function classify(step: StepInput, error: unknown): RunCode {
  if (error instanceof Error && error.message.includes('strict mode violation')) return 'AMBIGUOUS'
  switch (step.action) {
    case 'expectVisible': return 'NOT_VISIBLE'
    case 'expectText': return 'TEXT_MISMATCH'
    case 'expectUrl': return 'URL_MISMATCH'
    case 'navigate': return 'NAVIGATION_FAILED'
    default: return error instanceof Error && error.name === 'TimeoutError' ? 'STEP_TIMEOUT' : 'ACTION_FAILED'
  }
}
