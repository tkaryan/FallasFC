import { apiErrorSchema, type UpdateProfile } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { authorized, createTestApp } from '../../../testing/test-app'

function patchMe(body: string) {
  const received: UpdateProfile[] = []
  const app = createTestApp({
    profileService: {
      get: () => Promise.reject(new Error('unexpected')),
      update: (identity, changes) => {
        received.push(changes)
        return Promise.resolve({
          playerId: '22222222-2222-4222-8222-222222222222',
          email: identity.email,
          fullName: 'Jugador Uno',
          nickname: null,
          phone: null,
          preferredPosition: null,
          skinTone: 1,
          hairStyle: 0,
          hairColor: 0,
          jerseyNumber: null,
        })
      },
    },
  })
  const response = app.request('/api/v1/me', {
    method: 'PATCH',
    headers: { ...authorized.headers, 'Content-Type': 'application/json' },
    body,
  })
  return { response, received }
}

describe('PATCH /api/v1/me', () => {
  test('normalizes the input and drops fields that cannot be edited', async () => {
    const { response, received } = patchMe(
      JSON.stringify({ fullName: '  Ana Pérez ', email: 'otro@example.com', role: 'OWNER' }),
    )
    expect((await response).status).toBe(200)
    expect(received).toEqual([{ fullName: 'Ana Pérez' }])
  })

  test.each([
    ['an invalid phone', JSON.stringify({ phone: '12345' })],
    ['an unknown position', JSON.stringify({ preferredPosition: 'COACH' })],
    ['a body that is not JSON', '{'],
  ])('answers 400 with %s', async (_, body) => {
    const { response, received } = patchMe(body)
    expect((await response).status).toBe(400)
    expect(apiErrorSchema.safeParse(await (await response).json()).success).toBe(true)
    expect(received).toEqual([])
  })
})
