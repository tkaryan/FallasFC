import { createDatabase, schema } from '@fallas-fc/database'
import { afterAll, describe, expect, test } from 'bun:test'
import { createProfileRepository } from '../../players'
import { createNotificationRepository } from './notification.repository'

const url = process.env.TEST_DATABASE_URL

// Requires a dedicated, migrated test database; skipped when it is not configured.
describe.skipIf(!url)('notification repository', () => {
  const database = createDatabase(url ?? 'postgres://localhost/unused')
  const notifications = createNotificationRepository(database)

  afterAll(() => database.$client.close())

  async function newAccount(...titles: string[]) {
    const userId = crypto.randomUUID()
    await createProfileRepository(database).save({
      userId,
      email: 'jugador@example.com',
      fullName: 'Jugador Uno',
    })
    await database
      .insert(schema.notifications)
      .values(titles.map((title) => ({ userId, type: 'TEST', title, body: 'Prueba' })))
    return userId
  }
  const titles = async (userId: string) =>
    (await notifications.list(userId)).map(({ title }) => title).sort()

  test('removes one, but never one of another user', async () => {
    const [ownerId, strangerId] = await Promise.all([newAccount('A', 'B'), newAccount('C')])
    const target = (await notifications.list(ownerId)).find(({ title }) => title === 'A')
    if (!target) throw new Error('Fixture was not created')

    await notifications.remove(strangerId, target.id)
    expect(await titles(ownerId)).toEqual(['A', 'B'])
    await notifications.remove(ownerId, target.id)
    expect(await titles(ownerId)).toEqual(['B'])
  })

  test('removes what was read and keeps the rest', async () => {
    const [ownerId, otherId] = await Promise.all([newAccount('A', 'B'), newAccount('C')])
    const read = (await notifications.list(ownerId)).find(({ title }) => title === 'A')
    await notifications.markRead(ownerId, read?.id ?? '')
    await notifications.markAllRead(otherId)

    await notifications.removeRead(ownerId)
    expect(await titles(ownerId)).toEqual(['B'])
    expect(await titles(otherId)).toEqual(['C'])
  })
})
