import type { Reporter, TestCase, TestResult, TestStep } from '@playwright/test/reporter'
import { runCode, type ReporterMessage } from '@proofkit/contracts'

function send(message: ReporterMessage) {
  process.stdout.write(JSON.stringify(message) + '\n')
}

export default class RunReporter implements Reporter {
  printsToStdio() { return true }
  onStepBegin(_: TestCase, __: TestResult, step: TestStep) {
    if (step.category === 'test.step' && !step.parent) send({ type: 'step.started', stepId: step.title })
  }
  onStepEnd(_: TestCase, __: TestResult, step: TestStep) {
    if (step.category !== 'test.step' || step.parent) return
    const result = { stepId: step.title, durationMs: step.duration }
    if (!step.error) return send({ type: 'step.passed', ...result })
    const code = runCode.safeParse(step.error.message)
    send({ type: 'step.failed', ...result, error: code.success ? code.data : 'ACTION_FAILED' })
  }
  onStdOut(chunk: string | Buffer) {
    if (String(chunk) === 'proofkit:checkpoint\n') send({ type: 'checkpoint' })
  }
}
