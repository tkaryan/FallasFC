import type { Profile } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { testIdentity } from '../../../testing/test-app'
import type { ProfileRepository } from '../repositories/profile.repository'
import { createProfileService } from './profile.service'

function inMemoryRepository() {
  let stored: Profile | null = null
  let saves = 0
  const repository: ProfileRepository = {
    findByUserId: () => Promise.resolve(stored),
    save: ({ email, fullName }) => {
      saves += 1
      stored = stored
        ? { ...stored, email }
        : {
            playerId: '22222222-2222-4222-8222-222222222222',
            email,
            fullName,
            nickname: null,
            phone: null,
            preferredPosition: null,
            skinTone: 1,
            hairStyle: 0,
            hairColor: 0,
            jerseyNumber: null,
          }
      return Promise.resolve()
    },
    update: (_, changes) => {
      if (stored) stored = { ...stored, ...changes }
      return Promise.resolve()
    },
  }
  return { repository, saves: () => saves }
}

describe('profile service', () => {
  test('creates the profile only on first use', async () => {
    const { repository, saves } = inMemoryRepository()
    const service = createProfileService(repository)
    expect(await service.get(testIdentity)).toMatchObject({
      email: 'jugador@example.com',
      fullName: 'Jugador Uno',
    })
    await service.get(testIdentity)
    expect(saves()).toBe(1)
  })

  test.each([null, '', 'x', 'x'.repeat(81)])(
    'uses a default name when the suggested one is %p',
    async (suggestedName) => {
      const service = createProfileService(inMemoryRepository().repository)
      expect(await service.get({ ...testIdentity, suggestedName })).toMatchObject({
        fullName: 'Jugador',
      })
    },
  )

  test('follows an email change without losing the edited name', async () => {
    const service = createProfileService(inMemoryRepository().repository)
    await service.update(testIdentity, { fullName: 'Nombre Editado' })
    expect(await service.get({ ...testIdentity, email: 'nuevo@example.com' })).toMatchObject({
      email: 'nuevo@example.com',
      fullName: 'Nombre Editado',
    })
  })

  test('updates only the fields that were sent', async () => {
    const service = createProfileService(inMemoryRepository().repository)
    await service.update(testIdentity, { nickname: 'Uno', phone: '987654321' })
    expect(await service.update(testIdentity, { phone: null })).toMatchObject({
      fullName: 'Jugador Uno',
      nickname: 'Uno',
      phone: null,
    })
  })
})
