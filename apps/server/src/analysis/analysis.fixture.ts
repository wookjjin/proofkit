import { mockResponse } from '../scenarios/generation.fixture.ts'
import { openAIAnalyzer } from './analysis.openai.ts'
import type { AnalysisContext, AnalysisResult } from '@proofkit/contracts'

export function demoResult(context: AnalysisContext): AnalysisResult {
  const failure = context.steps.find(step => step.status === 'failed')
  return {
    schemaVersion: 1, summary: '모의 분석 결과', confidence: 'low', category: failure ? 'assertion' : 'unknown',
    causes: failure ? [{ description: '실패한 단계의 조건을 확인하세요.', evidenceRefs: [failure.ref, ...context.diagnostics.slice(0, 9).map(item => item.ref)] }] : [],
    suggestions: [{ priority: 'high', description: '실행 시점의 화면을 확인하세요.' }],
    limitations: ['테스트 전용 모의 응답입니다.'],
  }
}

export function demoAnalyzer() {
  return openAIAnalyzer('test-key', 'mock-analysis-model', async (_, init) => {
    const context = JSON.parse(JSON.parse(String(init?.body)).input)
    return mockResponse(demoResult(context))
  })
}
