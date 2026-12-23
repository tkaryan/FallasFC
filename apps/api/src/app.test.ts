import { apiErrorSchema } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { createTestApp } from './testing/test-app'

describe('app', () => {
  const app = createTestApp()

  test('only allows configured origins', async () => {
    const allowed = await app.request('/health', { headers: { Origin: 'http://localhost:5173' } })
    const blocked = await app.request('/health', { headers: { Origin: 'https://evil.test' } })
    expect(allowed.headers.get('access-control-allow-origin')).toBe('http://localhost:5173')
    expect(blocked.headers.get('access-control-allow-origin')).toBeNull()
  })

  test('lets the web send its token and use PATCH', async () => {
    const preflight = await app.request('/api/v1/me', {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    })
    expect(preflight.headers.get('access-control-allow-methods')).toContain('PATCH')
    expect(preflight.headers.get('access-control-allow-headers')).toContain('authorization')
  })

  test('returns the shared error shape for unknown routes', async () => {
    const response = await app.request('/unknown')
    expect(response.status).toBe(404)
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe('NOT_FOUND')
  })
})
