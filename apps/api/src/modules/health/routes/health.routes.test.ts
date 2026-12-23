import { healthResponseSchema } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { createTestApp } from '../../../testing/test-app'
import { createHealthService } from '../services/health.service'

const appWithPing = (ping: () => Promise<void>) =>
  createTestApp({ healthService: createHealthService({ ping }, 20) })

describe('GET /health', () => {
  test('returns 200 when the database answers', async () => {
    const response = await appWithPing(() => Promise.resolve()).request('/health')
    expect(response.status).toBe(200)
    expect(healthResponseSchema.parse(await response.json())).toMatchObject({
      status: 'ok',
      database: 'up',
    })
  })

  test.each([
    ['fails', () => Promise.reject(new Error('connection refused'))],
    ['does not answer in time', () => new Promise<void>(() => undefined)],
  ])('returns 503 when the database %s', async (_, ping) => {
    const response = await appWithPing(ping).request('/health')
    expect(response.status).toBe(503)
    expect(healthResponseSchema.parse(await response.json())).toMatchObject({
      status: 'degraded',
      database: 'down',
    })
  })
})
