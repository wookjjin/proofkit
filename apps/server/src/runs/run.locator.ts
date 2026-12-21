import type { Page } from '@playwright/test'
import type { StepInput } from '@proofkit/contracts'

type Target = Extract<StepInput, { target: unknown }>['target']
type Role = Parameters<Page['getByRole']>[0]
const roles = new Set<Role>([
  'alert','alertdialog','application','article','banner','blockquote','button','caption','cell','checkbox',
  'code','columnheader','combobox','complementary','contentinfo','definition','deletion','dialog','directory',
  'document','emphasis','feed','figure','form','generic','grid','gridcell','group','heading','img','insertion',
  'link','list','listbox','listitem','log','main','marquee','math','menu','menubar','menuitem','menuitemcheckbox',
  'menuitemradio','meter','navigation','none','note','option','paragraph','presentation','progressbar','radio',
  'radiogroup','region','row','rowgroup','rowheader','scrollbar','search','searchbox','separator','slider',
  'spinbutton','status','strong','subscript','superscript','switch','tab','table','tablist','tabpanel','term',
  'textbox','time','timer','toolbar','tooltip','tree','treegrid','treeitem',
])

export function supported(target: Target) {
  if (target.by === 'role') return roles.has(target.role as Role)
  return target.by !== 'css' || !target.value.includes('>>')
}

export function locate(page: Page, target: Target) {
  if (!supported(target)) throw new Error('Invalid locator')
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
