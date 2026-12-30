import { createDatabase, schema } from '@fallas-fc/database'
import { afterAll, describe, expect, test } from 'bun:test'
import { createMatchRepository } from '../../matches'
import { createProfileRepository } from '../../players'
import { createTeamRepository } from '../../teams'
import { createCardRepository } from './card.repository'
import { createStatsRepository } from './stats.repository'

const url = process.env.TEST_DATABASE_URL

// Requires a dedicated, migrated test database; skipped when it is not configured.
describe.skipIf(!url)('stats repository', () => {
  const database = createDatabase(url ?? 'postgres://localhost/unused')
  const profiles = createProfileRepository(database)
  const teams = createTeamRepository(database)
  const matches = createMatchRepository(database)
  const stats = createStatsRepository(database)
  const cards = createCardRepository(database)

  afterAll(() => database.$client.close())

  async function newPlayer() {
    const userId = crypto.randomUUID()
    await profiles.save({ userId, email: `${userId}@example.com`, fullName: 'Jugador' })
    const profile = await profiles.findByUserId(userId)
    if (!profile) throw new Error('Fixture was not created')
    return profile.playerId
  }

  test('keeps one score per rater and skill, and finds shared teams', async () => {
    const [ana, beto] = [await newPlayer(), await newPlayer()]
    const teamId = await teams.create(ana, { name: 'Equipo' })
    expect(await cards.sharedTeams(ana, beto)).toEqual([])
    await database.insert(schema.teamMembers).values({ teamId, playerId: beto, role: 'MEMBER' })
    expect(await cards.sharedTeams(ana, beto)).toEqual([teamId])

    await cards.rate(ana, beto, { skill: 'SPEED', score: 2 })
    await cards.rate(ana, beto, { skill: 'SPEED', score: 5 })
    expect(await cards.ratings(ana)).toEqual([{ raterId: beto, skill: 'SPEED', score: 5 }])
    expect(await cards.findPlayer(ana)).toMatchObject({ name: 'Jugador', avatar: { skinTone: 1 } })
    expect(await cards.findPlayer(crypto.randomUUID())).toBeNull()
  })

  test('reads appearances with goals and votes, and replaces what is recorded again', async () => {
    const [first, second] = [await newPlayer(), await newPlayer()]
    const teamId = await teams.create(first, { name: 'Equipo' })
    const startsAt = new Date(Date.now() - 3 * 3_600_000)
    const matchId = await matches.create({
      teamId,
      name: 'Sábado',
      startsAt,
      endsAt: new Date(startsAt.getTime() + 3_600_000),
      venueName: 'Cancha',
      venueUrl: null,
      reservationCost: '90.00',
      pricePerPerson: '45.00',
      maxParticipants: 10,
      guestLimit: 1,
      waitlistEnabled: true,
      paymentAccountId: null,
      organizerId: first,
      paymentValidationMode: 'MANUAL',
    })
    await matches.locked(matchId, async (match) => {
      await match.update({ status: 'OPEN' })
      await match.join(first, null, 'CONFIRMED')
      await match.join(second, null, 'CONFIRMED')
    })
    const seats = await matches.participants(matchId)
    const a = seats.find((p) => p.playerId === first)?.id ?? ''
    const b = seats.find((p) => p.playerId === second)?.id ?? ''

    await stats.record(a, { goals: 1, assists: 0 })
    await stats.record(a, { goals: 3, assists: 2 })
    await stats.vote(b, a)
    await stats.vote(b, a)

    const now = new Date()
    for (const scope of [{ matchId }, { teamId }, { playerId: second }]) {
      const rows = await stats.appearances(scope, now)
      expect(rows.find((row) => row.participantId === a)).toMatchObject({
        goals: 3,
        assists: 2,
        votes: 1,
        hasAccount: true,
      })
      expect(rows).toHaveLength(2)
    }
    expect(await stats.votes(matchId)).toEqual([{ voterId: b, candidateId: a }])

    await matches.locked(matchId, async (match) => {
      await match.setStatus(b, 'ABSENT')
    })
    expect(await stats.appearances({ matchId }, now)).toMatchObject([{ votes: 0 }])
    expect(await stats.votes(matchId)).toEqual([])
  })
})
