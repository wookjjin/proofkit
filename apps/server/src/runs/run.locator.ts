import type { Page } from '@playwright/test'
import { supportedLocator, type StepInput } from '@proofkit/contracts'

type Target = Extract<StepInput, { target: unknown }>['target']
type Role = Parameters<Page['getByRole']>[0]

export function locate(page: Page, target: Target) {
  if (!supportedLocator(target)) throw new Error('Invalid locator')
  const { value } = target
  switch (target.by) {
    case 'role': return page.getByRole(target.role as Role, { name: value, exact: true })
    case 'label': return page.getByLabel(value, { exact: true })
    case 'placeholder': return page.getByPlaceholder(value, { exact: true })
    case 'text': return page.getByText(value, { exact: true })
    case 'testId': return page.getByTestId(value)
    case 'css': return page.locator('css=' + value)
  }
}
