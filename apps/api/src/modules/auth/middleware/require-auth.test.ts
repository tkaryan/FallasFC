import { apiErrorSchema } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { authorized, createTestApp } from '../../../testing/test-app'
import { AuthUnavailableError } from '../providers/token-verifier'

describe('requireAuth', () => {
  test.each([
    ['no header', undefined],
    ['another scheme', 'Basic valid-token'],
    ['an invalid token', 'Bearer other-token'],
    ['an empty token', 'Bearer '],
  ])('answers 401 with %s', async (_, authorization) => {
    const response = await createTestApp().request('/api/v1/me', {
      headers: authorization ? { Authorization: authorization } : {},
    })
    expect(response.status).toBe(401)
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe('UNAUTHENTICATED')
  })

  test('answers 503, not 401, when the session cannot be checked', async () => {
    const app = createTestApp({
      tokenVerifier: { verify: () => Promise.reject(new AuthUnavailableError()) },
    })
    expect((await app.request('/api/v1/me', authorized)).status).toBe(503)
  })
})
