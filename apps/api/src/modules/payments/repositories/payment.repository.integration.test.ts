import { createDatabase } from '@fallas-fc/database'
import { afterAll, describe, expect, test } from 'bun:test'
import { createMatchRepository, createMatchService } from '../../matches'
import { createProfileRepository } from '../../players'
import { createPaymentAccountRepository, createTeamRepository } from '../../teams'
import { createPaymentService } from '../services/payment.service'
import { createPaymentRepository } from './payment.repository'

const url = process.env.TEST_DATABASE_URL

// Requires a dedicated, migrated test database; skipped when it is not configured.
describe.skipIf(!url)('payments against PostgreSQL', () => {
  const database = createDatabase(url ?? 'postgres://localhost/unused')
  const profiles = createProfileRepository(database)
  const teams = createTeamRepository(database)
  const matches = createMatchRepository(database)
  const matchService = createMatchService({
    matches,
    teams,
    paymentAccounts: createPaymentAccountRepository(database),
  })
  const service = createPaymentService({
    payments: createPaymentRepository(database),
    matches,
    teams,
  })

  afterAll(() => database.$client.close())

  test('records one payment for simultaneous requests and audits its confirmation', async () => {
    const userId = crypto.randomUUID()
    await profiles.save({ userId, email: `${userId}@example.com`, fullName: 'Dueña' })
    const profile = await profiles.findByUserId(userId)
    if (!profile) throw new Error('Fixture was not created')
    const owner = { userId, playerId: profile.playerId }

    const teamId = await teams.create(owner.playerId, { name: 'Equipo' })
    const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString()
    const match = await matchService.create(teamId, owner, {
      name: 'Jueves',
      startsAt: inHours(48),
      endsAt: inHours(49),
      venueName: 'Cancha',
      reservationCost: '80',
      pricePerPerson: '8.10',
      maxParticipants: 4,
    })
    await matchService.update(match.id, owner, { status: 'OPEN' })
    await matchService.join(match.id, owner)
    await matchService.addGuest(match.id, owner, 'Invitado')
    const participantIds = (await service.board(match.id, owner)).debts.map((d) => d.participantId)

    const declare = () =>
      service.declare(match.id, owner, {
        participantIds,
        method: 'YAPE',
        idempotencyKey: crypto.randomUUID(),
      })
    const results = await Promise.allSettled([declare(), declare()])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)

    const [payment] = (await service.board(match.id, owner)).payments
    expect(payment).toMatchObject({ amount: '16.20', status: 'REVIEW' })
    await service.confirm(payment?.id ?? '', owner)
    expect((await service.history(payment?.id ?? '', owner)).map((h) => h.newStatus)).toEqual([
      'REVIEW',
      'CONFIRMED',
    ])
    expect(await service.summary(match.id, owner)).toMatchObject({ confirmed: '16.20' })
  })
})
