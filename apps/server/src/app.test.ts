import { test, expect } from 'vitest'
import { healthSchema } from '@proofkit/contracts'
import { createServer } from './app.ts'

test('GET /health returns the shared contract', async () => {
  const app = createServer()
  try {
    const response = await app.inject({ method: 'GET', url: '/health' })
    expect(response.statusCode).toBe(200)
    healthSchema.parse(response.json())
  } finally {
    await app.close()
  }
})
