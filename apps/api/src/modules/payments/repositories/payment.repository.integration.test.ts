import { eq } from 'drizzle-orm'
import { createDatabase, schema } from '@fallas-fc/database'
import { afterAll, describe, expect, test } from 'bun:test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createNotificationRepository, createPushRepository } from '../../notifications'
import { createMatchRepository, createMatchService } from '../../matches'
import { createProfileRepository } from '../../players'
import { createPaymentAccountRepository, createTeamRepository } from '../../teams'
import { createAnalysisService, type AnalysisDependencies } from '../services/analysis.service'
import { createAnalysisRepository } from './analysis.repository'
import { createEnrollmentService } from '../services/enrollment.service'
import { createPaymentService } from '../services/payment.service'
import { createLocalReceiptStorage } from '../storage/receipt-storage'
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
    storage: createLocalReceiptStorage(join(tmpdir(), 'fallas-fc-receipts-test')),
  })

  afterAll(() => database.$client.close())

  test('signs up and pays with one receipt, and a retry changes nothing', async () => {
    const people = await Promise.all(
      ['Dueña', 'Ana'].map(async (fullName) => {
        const userId = crypto.randomUUID()
        await profiles.save({ userId, email: `${userId}@example.com`, fullName })
        const profile = await profiles.findByUserId(userId)
        if (!profile) throw new Error('Fixture was not created')
        return { userId, playerId: profile.playerId }
      }),
    )
    const [owner, ana] = people
    if (!owner || !ana) throw new Error('Fixture was not created')
    const teamId = await teams.create(owner.playerId, { name: 'Equipo' })
    await database.insert(schema.teamMembers).values({ teamId, playerId: ana.playerId })
    const match = await matchService.create(teamId, owner, {
      name: 'Jueves',
      startsAt: new Date(Date.now() + 3_600_000).toISOString(),
      endsAt: new Date(Date.now() + 7_200_000).toISOString(),
      venueName: 'Cancha',
      reservationCost: '80',
      pricePerPerson: '8.10',
      maxParticipants: 4,
    })
    await matchService.update(match.id, owner, { status: 'OPEN' })
    expect(matchService.join(match.id, ana)).rejects.toMatchObject({ code: 'RECEIPT_REQUIRED' })

    const enrollment = createEnrollmentService({ matches: matchService, payments: service })
    const values = {
      self: true,
      guests: ['Amigo'],
      method: 'YAPE' as const,
      idempotencyKey: crypto.randomUUID(),
    }
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
    const png = new Uint8Array([...signature, ...new TextEncoder().encode(crypto.randomUUID())])
    const signUp = () => enrollment.signUp({ matchId: match.id }, ana, values, png)
    expect((await signUp()).confirmedCount).toBe(2)
    const after = await signUp()
    expect(after.confirmedCount).toBe(2)
    expect(after.viewer).toMatchObject({ status: 'CONFIRMED', hasPaid: true, guestsUsed: 1 })

    const board = await service.board(match.id, owner)
    expect(board.payments).toMatchObject([{ amount: '16.20', status: 'REVIEW' }])
    expect(board.payments[0]?.receiptIds).toHaveLength(1)
  })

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
      service.declare(
        match.id,
        owner,
        { participantIds, method: 'CASH', idempotencyKey: crypto.randomUUID() },
        null,
      )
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

    await service.sendBack(payment?.id ?? '', owner)
    // Unique per run: an image already used elsewhere is flagged and never analyzed.
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
    const png = new Uint8Array([...signature, ...new TextEncoder().encode(crypto.randomUUID())])
    const board = await service.uploadReceipt(payment?.id ?? '', owner, png)
    const [receiptId] = board.payments[0]?.receiptIds ?? []
    const { content } = await service.receipt(receiptId ?? '', owner)
    expect(new Uint8Array(await content.arrayBuffer())).toEqual(png)

    // The analysis claims the new receipt once and confirms as the system.
    const analyses = createAnalysisRepository(database)
    await database
      .update(schema.matches)
      .set({ paymentValidationMode: 'AI_ASSISTED' })
      .where(eq(schema.matches.id, match.id))
    const dependencies: AnalysisDependencies = {
      analyzer: {
        model: 'fake',
        analyze: () =>
          Promise.resolve({
            isReceipt: true,
            provider: 'YAPE',
            amount: 16.2,
            currency: 'PEN',
            recipientName: 'Nadie Conocido',
            recipientPhoneDigits: null,
            operationNumber: '999',
            transactionDate: new Date().toISOString().slice(0, 10),
            transactionStatus: 'SUCCESS',
          }),
      },
      analyses,
      payments: createPaymentRepository(database),
      matches,
      storage: createLocalReceiptStorage(join(tmpdir(), 'fallas-fc-receipts-test')),
      autoConfirm: true,
      dailyLimit: 1000,
    }
    const paymentId = payment?.id ?? ''
    // Regression: the stored state must be readable by SQL, or retries and limits do nothing.
    const since = new Date(Date.now() - 60_000)
    const afterLease = new Date(Date.now() + 10 * 60_000)
    let job = await analyses.claim(new Date(), 60_000, 'fake')
    while (job && job.paymentId !== paymentId)
      job = await analyses.claim(new Date(), 60_000, 'fake')
    expect(job?.previous).toBeNull()
    expect(await analyses.startedSince(since)).toBeGreaterThan(0)
    let retried = await analyses.claim(afterLease, 60_000, 'fake')
    while (retried && retried.paymentId !== paymentId) {
      retried = await analyses.claim(afterLease, 60_000, 'fake')
    }
    expect(retried?.previous).toMatchObject({ state: 'RUNNING', attempts: 1 })

    // Once its lease is over it is analyzed; the recipient does not match, so it stays in review.
    const muchLater = new Date(afterLease.getTime() + 10 * 60_000)
    const retry = createAnalysisService({ ...dependencies, clock: () => muchLater })
    let analyzed = await service.board(match.id, owner)
    for (let i = 0; i < 50 && analyzed.payments[0]?.analysis?.pending !== false; i++) {
      await retry.analyzeNext()
      analyzed = await service.board(match.id, owner)
    }
    expect(analyzed.payments[0]?.analysis).toMatchObject({ pending: false })
    expect(analyzed.payments[0]).toMatchObject({
      status: 'REVIEW',
      reviewReason: 'INVALID_RECIPIENT',
    })

    const notifications = createNotificationRepository(database)
    expect(await notifications.unreadCount(userId)).toBeGreaterThan(0)
    expect(await notifications.list(crypto.randomUUID())).toEqual([])
    await notifications.markAllRead(userId)
    expect(await notifications.unreadCount(userId)).toBe(0)

    // A notice for a subscribed user is queued, claimed once and marked as sent.
    const push = createPushRepository(database)
    const subscription = {
      endpoint: `https://fcm.googleapis.com/fcm/send/${userId}`,
      keys: { p256dh: 'key', auth: 'auth' },
    }
    const subscriptionId = await push.subscribe(userId, subscription)
    expect(await push.subscribe(userId, subscription)).toBe(subscriptionId)
    await service.sendBack(payment?.id ?? '', owner)
    await service.uploadReceipt(payment?.id ?? '', owner, png)
    await service.confirm(payment?.id ?? '', owner)
    await service.sendBack(payment?.id ?? '', owner)

    const later = new Date(Date.now() + 1000)
    const claimed = (await push.claim(later, 100, 60_000)).filter((d) =>
      d.subscriptions.some((s) => s.id === subscriptionId),
    )
    expect(claimed.length).toBeGreaterThan(0)
    expect(await push.claim(later, 100, 60_000)).toEqual([])
    for (const delivery of claimed) await push.markSent(delivery.id, later)
    await push.unsubscribe(userId, subscriptionId)
  })
})
