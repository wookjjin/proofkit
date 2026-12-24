import { createScenarioSchema, supportedLocator, destinationAllowed, type Project, type ScenarioInput, type StepInput } from '@proofkit/contracts'

export type Action = StepInput['action']
export type Target = Extract<StepInput, { target: unknown }>['target']
export const actions = {
  navigate: '페이지 이동', click: '클릭', fill: '텍스트 입력', selectOption: '옵션 선택',
  check: '체크박스 선택', expectVisible: '요소 표시 검증', expectText: '텍스트 검증', expectUrl: 'URL 검증',
} satisfies Record<Action, string>
export const locators = {
  role: '역할', label: '레이블', placeholder: '플레이스홀더', text: '텍스트', testId: '테스트 ID', css: 'CSS 선택자',
} satisfies Record<Target['by'], string>

export function changeLocator(by: Target['by']): Target {
  return by === 'role' ? { by, role: 'button', value: '' } : { by, value: '' }
}
export function changeAction(action: Action, old?: StepInput): StepInput {
  const id = old?.id ? { id: old.id } : {}
  const target = old && 'target' in old ? old.target : changeLocator(action === 'fill' ? 'label' : 'role')
  switch (action) {
    case 'navigate': return { ...id, action, url: '' }
    case 'expectUrl': return { ...id, action, value: '' }
    case 'fill': case 'selectOption': case 'expectText': return { ...id, action, target, value: '' }
    default: return { ...id, action, target }
  }
}

export function row(step: StepInput) {
  return { key: crypto.randomUUID(), step }
}
export function move<T>(rows: T[], index: number, offset: number) {
  const next = index + offset
  if (index < 0 || next < 0 || next >= rows.length) return
  rows.splice(next, 0, ...rows.splice(index, 1))
}
export function summary(step: StepInput) {
  if ('target' in step) {
    const t = step.target
    return (t.by === 'role' ? t.role : locators[t.by]) + ' / ' + (t.value || '대상 미입력')
  }
  return (step.action === 'navigate' ? step.url : step.value).split(/[?#]/)[0] || 'URL 미입력'
}
export function preview(data: ScenarioInput) {
  return JSON.stringify({
    ...data,
    steps: data.steps.map(step => {
      if (step.action === 'fill' || step.action === 'selectOption') return { ...step, value: '••••' }
      if (step.action === 'navigate') return { ...step, url: step.url.replace(/[?#].*/, '?••••') }
      if (step.action === 'expectUrl') return { ...step, value: step.value.replace(/[?#].*/, '?••••') }
      return step
    }),
  }, null, 2)
}

export type Issue = { index: number, field: string, message: string }
export function validate(project: Project, input: ScenarioInput) {
  const issues: Issue[] = []
  const result = createScenarioSchema.safeParse(input)
  if (!result.success) {
    for (const issue of result.error.issues) {
      const index = Number(issue.path[1] ?? -1)
      const field = index < 0 ? String(issue.path[0]) : issue.path.slice(2).join('-')
      const step = input.steps[index]
      const message = field === 'title' ? '시나리오 이름을 입력해 주세요.'
        : field === 'target-role' ? '역할을 입력해 주세요.'
        : field === 'target-value' ? '대상을 입력해 주세요.'
        : step?.action === 'navigate' || step?.action === 'expectUrl' ? '경로 또는 HTTP(S) 주소를 입력해 주세요.'
        : '입력값과 길이를 확인해 주세요.'
      issues.push({ index, field, message })
    }
  }
  input.steps.forEach((step, index) => {
    if (issues.some(i => i.index === index)) return
    if ('target' in step && !supportedLocator(step.target)) {
      issues.push(step.target.by === 'role'
        ? { index, field: 'target-role', message: '지원하는 역할을 입력해 주세요. 예를 들어 button을 사용할 수 있습니다.' }
        : { index, field: 'target-value', message: 'CSS 선택자에서 >> 연결 구문을 제거해 주세요.' })
    }
    if (!destinationAllowed(project, step)) {
      issues.push({ index, field: step.action === 'navigate' ? 'url' : 'value', message: '프로젝트에서 허용한 주소를 입력해 주세요.' })
    }
  })
  return issues.sort((a, b) => a.index - b.index)
}
