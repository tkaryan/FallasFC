import { createDatabase, schema } from '@fallas-fc/database'
import { afterAll, describe, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { createProfileRepository } from '../../players'
import { createPaymentAccountRepository, createTeamRepository } from '../../teams'
import { createMatchService } from '../services/match.service'
import { createLineupRepository } from './lineup.repository'
import { createMatchRepository } from './match.repository'

const url = process.env.TEST_DATABASE_URL

// Requires a dedicated, migrated test database; skipped when it is not configured.
describe.skipIf(!url)('matches against PostgreSQL', () => {
  const database = createDatabase(url ?? 'postgres://localhost/unused')
  const profiles = createProfileRepository(database)
  const teams = createTeamRepository(database)
  const matches = createMatchRepository(database)
  const service = createMatchService({
    matches,
    teams,
    paymentAccounts: createPaymentAccountRepository(database),
  })

  afterAll(() => database.$client.close())

  async function newPlayer() {
    const userId = crypto.randomUUID()
    await profiles.save({ userId, email: `${userId}@example.com`, fullName: 'Jugador' })
    const profile = await profiles.findByUserId(userId)
    if (!profile) throw new Error('Fixture was not created')
    return { userId, playerId: profile.playerId }
  }

  test('never exceeds the capacity with simultaneous sign-ups', async () => {
    const owner = await newPlayer()
    const teamId = await teams.create(owner.playerId, { name: 'Equipo' })
    const inDays = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString()
    const created = await service.create(teamId, owner, {
      name: 'Jueves',
      startsAt: inDays(48),
      endsAt: inDays(49),
      venueName: 'Cancha',
      reservationCost: '80',
      pricePerPerson: '8',
      maxParticipants: 3,
    })
    await service.update(created.id, owner, { status: 'OPEN' })

    const { token } = await service.invite(created.id, owner)
    const guests = await Promise.all(Array.from({ length: 2 }, newPlayer))
    await Promise.all([
      service.join(created.id, owner),
      service.addGuest(created.id, owner, 'Invitado Uno').catch(() => null),
      ...guests.map((guest) =>
        service.signUp({ token }, guest, { self: true, guests: [] }).catch(() => null),
      ),
    ])

    const after = await service.get(created.id, owner)
    expect(after.confirmedCount).toBe(3)
    expect(after.status).toBe('FULL')
    // Two guests per player: one of the three attempts did not fit.
    const people = await service.participants(created.id, owner)
    expect(people).toHaveLength(3)
    expect(await matches.listForPlayer(owner.playerId, new Date())).toMatchObject([
      { id: created.id, confirmedCount: 3 },
    ])
  })

  test('keeps the lineup of seated players and forgets whoever left', async () => {
    const owner = await newPlayer()
    const teamId = await teams.create(owner.playerId, { name: 'Equipo' })
    const created = await service.create(teamId, owner, {
      name: 'Sábado',
      startsAt: new Date(Date.now() + 3_600_000).toISOString(),
      endsAt: new Date(Date.now() + 7_200_000).toISOString(),
      venueName: 'Cancha',
      reservationCost: '0',
      maxParticipants: 12,
    })
    await service.update(created.id, owner, { status: 'OPEN' })
    await service.join(created.id, owner)
    const lineups = createLineupRepository(database)
    const [player] = (await lineups.find(created.id)).players
    const participantId = player?.participantId ?? ''
    expect(player?.spot).toBeNull()

    const stranger = { participantId: crypto.randomUUID(), x: 10, y: 10 }
    const spots = [{ participantId, x: 50, y: 95 }, stranger]
    await lineups.save(created.id, { pitchSize: 7, spots })
    expect(await lineups.find(created.id)).toMatchObject({
      pitchSize: 7,
      players: [{ participantId, spot: { x: 50, y: 95 } }],
    })

    await service.leave(created.id, owner)
    expect((await lineups.find(created.id)).players).toEqual([])
    await service.join(created.id, owner)
    expect((await lineups.find(created.id)).players[0]?.spot).toBeNull()
  })

  test('closes at kickoff, finishes at the end and asks for votes only once', async () => {
    const owner = await newPlayer()
    const teamId = await teams.create(owner.playerId, { name: 'Equipo' })
    const hour = 3_600_000
    const now = new Date()
    const at = (hours: number) => new Date(now.getTime() + hours * hour)
    const created = await service.create(teamId, owner, {
      name: 'Viernes',
      startsAt: at(1).toISOString(),
      endsAt: at(2).toISOString(),
      venueName: 'Cancha',
      reservationCost: '100',
      maxParticipants: 14,
    })
    expect(created.pricePerPerson).toBe('7.20')
    await service.update(created.id, owner, { status: 'OPEN' })
    await service.join(created.id, owner)

    const move = (startsAt: Date, endsAt: Date) =>
      database
        .update(schema.matches)
        .set({ startsAt, endsAt })
        .where(eq(schema.matches.id, created.id))
    const status = async () => (await service.get(created.id, owner)).status
    const notices = () =>
      database
        .select({ type: schema.notifications.type })
        .from(schema.notifications)
        .where(eq(schema.notifications.userId, owner.userId))

    await matches.closeDue(now)
    expect(await status()).toBe('OPEN')
    await move(at(-1), at(1))
    await matches.closeDue(now)
    expect(await status()).toBe('CLOSED')
    await move(at(-3), at(-1))
    await matches.closeDue(now)
    await matches.closeDue(now)
    expect(await status()).toBe('FINISHED')
    expect((await notices()).filter((notice) => notice.type === 'MVP_VOTING')).toHaveLength(1)
  })
})
