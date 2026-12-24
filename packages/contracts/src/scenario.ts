import { z } from 'zod'
import { title, description, metadata, idSchema, httpUrl, type Project } from './project.ts'

const text = z.string().trim().min(1).max(2048)
const locator = <T extends string>(by: T) => z.strictObject({ by: z.literal(by), value: text })
export const locatorSchema = z.discriminatedUnion('by', [
  locator('role').extend({ role: title }), locator('label'), locator('placeholder'),
  locator('text'), locator('testId'), locator('css'),
])
const roles = new Set<string>([
  'alert','alertdialog','application','article','banner','blockquote','button','caption','cell','checkbox',
  'code','columnheader','combobox','complementary','contentinfo','definition','deletion','dialog','directory',
  'document','emphasis','feed','figure','form','generic','grid','gridcell','group','heading','img','insertion',
  'link','list','listbox','listitem','log','main','marquee','math','menu','menubar','menuitem','menuitemcheckbox',
  'menuitemradio','meter','navigation','none','note','option','paragraph','presentation','progressbar','radio',
  'radiogroup','region','row','rowgroup','rowheader','scrollbar','search','searchbox','separator','slider',
  'spinbutton','status','strong','subscript','superscript','switch','tab','table','tablist','tabpanel','term',
  'textbox','time','timer','toolbar','tooltip','tree','treegrid','treeitem',
])

export function supportedLocator(target: z.infer<typeof locatorSchema>) {
  if (target.by === 'role') return roles.has(target.role)
  return target.by !== 'css' || !target.value.includes('>>')
}

const target = locatorSchema
const value = z.string().max(4096)
const url = text.refine(s => !!httpUrl(s, 'http://localhost/'), '올바른 경로 또는 HTTP(S) 주소가 필요합니다.')
const step = <T extends string>(action: T) => z.strictObject({ id: idSchema.optional(), action: z.literal(action) })
export const stepSchema = z.discriminatedUnion('action', [
  step('navigate').extend({ url }),
  step('click').extend({ target }),
  step('fill').extend({ target, value }),
  step('selectOption').extend({ target, value }),
  step('check').extend({ target }),
  step('expectVisible').extend({ target }),
  step('expectText').extend({ target, value }),
  step('expectUrl').extend({ value: url }),
])
export type StepInput = z.infer<typeof stepSchema>
export const stepLimit = 200
const steps = z.array(stepSchema).max(stepLimit).refine(items => {
  const ids = items.flatMap(item => item.id ? [item.id] : [])
  return new Set(ids).size === ids.length
}, '단계 ID가 중복되었습니다.')
const fields = z.strictObject({ title, description, requirements: description.optional(), steps })
export const createScenarioSchema = fields.extend({ description: description.default('') })
export type ScenarioInput = z.output<typeof createScenarioSchema>
export const patchScenarioSchema = fields.partial().refine(data => Object.keys(data).length > 0)
export const scenarioSchema = fields.extend({
  ...metadata, projectId: idSchema, revision: z.int().positive(),
  steps: steps.transform((items, ctx) => items.map(item => {
    if (!item.id) {
      ctx.addIssue({ code: 'custom', message: '저장된 단계에 ID가 없습니다.' })
      return z.NEVER
    }
    return { ...item, id: item.id }
  })),
})
export type Scenario = z.infer<typeof scenarioSchema>
export function needsTestValue(step: StepInput) {
  return step.action === 'fill' && /<TEST_(EMAIL|PASSWORD|VALUE)>/.test(step.value)
}

export const runnableSchema = scenarioSchema.refine(
  s => s.steps.some(step => step.action.startsWith('expect')),
  { path: ['steps'], message: '실행하려면 검증 단계가 필요합니다.' },
).refine(s => !s.steps.some(needsTestValue),
  { path: ['steps'], message: '테스트 전용 입력값을 지정해 주세요.' })

export function destinationAllowed(project: Project, step: StepInput) {
  const path = step.action === 'navigate' ? step.url : step.action === 'expectUrl' ? step.value : null
  return path === null || project.allowedOrigins.includes(httpUrl(path, project.baseUrl)?.origin ?? '')
}

export function destinationsAllowed(project: Project, scenario: Scenario) {
  return scenario.steps.every(step => destinationAllowed(project, step))
}
