import { readFileSync } from 'node:fs'
import { openAIGenerator } from './generation.openai.ts'

export function mockResponse(output: unknown, status = 'completed', refuse = false) {
  const content = refuse ? { type: 'refusal', refusal: 'private reason' }
    : { type: 'output_text', text: JSON.stringify(output), annotations: [] }
  return Response.json({ id: 'resp_mock', object: 'response', status,
    output: [{ type: 'message', role: 'assistant', status, content: [content] }] })
}

export function demoGenerator() {
  const fixture = JSON.parse(readFileSync(new URL('../../../../examples/demo-app/scenarios/login-success.json', import.meta.url), 'utf8'))
  fixture.steps[1].value = '<TEST_EMAIL>'
  fixture.steps[2].value = '<TEST_PASSWORD>'
  return openAIGenerator('test-key', 'mock', async (_, init) => {
    const { requirements } = JSON.parse(JSON.parse(String(init?.body)).input)
    await new Promise(resolve => setTimeout(resolve, 250))
    return mockResponse({ ...fixture, description: '데모 로그인' }, 'completed', requirements === '거부')
  })
}
