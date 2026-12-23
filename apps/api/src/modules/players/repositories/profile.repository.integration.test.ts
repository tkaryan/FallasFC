import { createDatabase, schema } from '@fallas-fc/database'
import { afterAll, describe, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { createTeamRepository } from '../../teams'
import { createProfileRepository } from './profile.repository'

const url = process.env.TEST_DATABASE_URL

// Requires a dedicated, migrated test database; skipped when it is not configured.
describe.skipIf(!url)('profile and team repositories', () => {
  const database = createDatabase(url ?? 'postgres://localhost/unused')
  const profiles = createProfileRepository(database)
  const teams = createTeamRepository(database)

  afterAll(() => database.$client.close())

  async function newAccount() {
    const userId = crypto.randomUUID()
    await profiles.save({ userId, email: 'jugador@example.com', fullName: 'Jugador Uno' })
    return userId
  }

  test('creates a single player under concurrent first requests', async () => {
    const userId = crypto.randomUUID()
    const account = { userId, email: 'a@example.com', fullName: 'Jugador Uno' }
    await Promise.all(Array.from({ length: 5 }, () => profiles.save(account)))

    const players = await database
      .select()
      .from(schema.players)
      .where(eq(schema.players.userId, userId))
    expect(players).toHaveLength(1)
  })

  test('refreshes the email and keeps the edited data', async () => {
    const userId = await newAccount()
    await profiles.update(userId, { fullName: 'Nombre Editado', preferredPosition: 'FORWARD' })
    await profiles.save({ userId, email: 'nuevo@example.com', fullName: 'Otro' })
    expect(await profiles.findByUserId(userId)).toMatchObject({
      email: 'nuevo@example.com',
      fullName: 'Nombre Editado',
      preferredPosition: 'FORWARD',
      nickname: null,
    })
  })

  test('returns a team only to its members, with their role', async () => {
    const [memberId, strangerId] = await Promise.all([newAccount(), newAccount()])
    const member = await profiles.findByUserId(memberId)
    const [team] = await database.insert(schema.teams).values({ name: 'Equipo' }).returning()
    if (!member || !team) throw new Error('Fixture was not created')
    await database
      .insert(schema.teamMembers)
      .values({ teamId: team.id, playerId: member.playerId, role: 'ADMIN' })

    expect(await teams.findForMember(team.id, memberId)).toMatchObject({ role: 'ADMIN' })
    expect(await teams.findForMember(team.id, strangerId)).toBeNull()
  })
})
