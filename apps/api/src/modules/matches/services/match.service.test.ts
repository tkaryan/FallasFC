import type { MatchStatus, PaymentMethod, TeamRole } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import type {
  LockedMatch,
  MatchRecord,
  MatchRepository,
  ParticipantRecord,
} from '../repositories/match.repository'
import { createMatchService, type Viewer } from './match.service'

const NOW = new Date('2026-01-01T12:00:00Z')
const person = (name: string): Viewer => ({ userId: `user-${name}`, playerId: name })
const admin = person('admin')
const ana = person('ana')
const beto = person('beto')
const carla = person('carla')
const outsider = person('outsider')
const roles: Record<string, TeamRole> = {
  'user-admin': 'ADMIN',
  'user-ana': 'MEMBER',
  'user-beto': 'MEMBER',
  'user-carla': 'MEMBER',
}

function setup(overrides: Partial<MatchRecord> = {}, paymentMethods: PaymentMethod[] = ['CASH']) {
  const match: MatchRecord = {
    id: 'match',
    teamId: 'team',
    teamName: 'Fallas',
    name: 'Jueves',
    status: 'OPEN',
    startsAt: new Date('2026-01-08T20:00:00Z'),
    endsAt: new Date('2026-01-08T21:00:00Z'),
    venueName: 'Cancha',
    venueUrl: null,
    currency: 'PEN',
    reservationCost: '80.00',
    pricePerPerson: '8.00',
    maxParticipants: 2,
    guestLimit: 1,
    waitlistEnabled: true,
    paymentAccountId: null,
    ...overrides,
  }
  const participants: ParticipantRecord[] = []
  let sequence = 0

  const notices: [string, string][] = []
  const locked: LockedMatch = {
    match,
    participants,
    notify(playerIds, notice) {
      for (const id of playerIds) notices.push([id, notice.type])
      return Promise.resolve()
    },
    update(changes) {
      Object.assign(match, changes)
      return Promise.resolve()
    },
    join(playerId, invitedById, status) {
      const index = participants.findIndex((p) => p.playerId === playerId)
      const [previous] = index >= 0 ? participants.splice(index, 1) : []
      participants.push({
        id: previous?.id ?? `p${++sequence}`,
        playerId,
        name: playerId,
        invitedById,
        invitedByName: invitedById,
        hasAccount: !playerId.startsWith('guest:'),
        status,
        joinedAt: NOW,
        hasPaid: previous?.hasPaid ?? false,
      })
      return Promise.resolve()
    },
    addGuest(fullName, invitedById, status) {
      return this.join(`guest:${fullName}`, invitedById, status)
    },
    linkGuest(id, playerId) {
      const target = participants.find((p) => p.id === id)
      if (target) {
        target.playerId = playerId
        target.hasAccount = true
      }
      return Promise.resolve()
    },
    setStatus(participantId, status) {
      const found = participants.find((p) => p.id === participantId)
      if (found) found.status = status
      return Promise.resolve()
    },
  }

  const tokens = new Map<string, { participantId?: string; createdById: string; expiresAt: Date }>()
  const repository: MatchRepository = {
    create: () => Promise.resolve(match.id),
    find: () => Promise.resolve({ ...match }),
    participants: () => Promise.resolve(participants.map((p) => ({ ...p }))),
    listForTeam: () => Promise.resolve([]),
    listForPlayer: () => Promise.resolve([]),
    recipient: () => Promise.resolve(null),
    locked: (_, work) => work(locked),
    closeDue: () => Promise.resolve(),
    createInvitation: ({ token, createdById, expiresAt, participantId }) => {
      tokens.set(token, { createdById, expiresAt, participantId })
      return Promise.resolve()
    },
    findInvitation: (token) => {
      const found = tokens.get(token)
      return Promise.resolve(
        found
          ? {
              ...found,
              matchId: match.id,
              inviterName: found.createdById,
              inviterUserId: `user-${found.createdById}`,
              revokedAt: null,
            }
          : null,
      )
    },
  }

  const service = createMatchService({
    matches: repository,
    teams: {
      findForMember: (_, userId) => {
        const role = roles[userId]
        return Promise.resolve(
          role
            ? {
                id: 'team',
                name: 'Fallas',
                description: null,
                primaryColor: null,
                secondaryColor: null,
                whatsappUrl: null,
                role,
              }
            : null,
        )
      },
      findSettings: () =>
        Promise.resolve({ defaultGuestLimit: 1, paymentMethods, paymentValidationMode: 'MANUAL' }),
    },
    paymentAccounts: { listActive: () => Promise.resolve([]) },
    now: () => NOW,
  })

  const statuses = () =>
    Object.fromEntries(participants.map((p) => [p.playerId, p.status] as const))

  return { service, match, participants, statuses, notices }
}

const codeOf = (promise: Promise<unknown>) =>
  promise.then(
    () => 'OK',
    (error: unknown) => (error as { code: string }).code,
  )

describe('seats', () => {
  test('fills up, queues and promotes the oldest when someone leaves', async () => {
    const { service, match, statuses, notices } = setup()
    await service.join('match', ana)
    expect(match.status).toBe('OPEN')
    await service.join('match', beto)
    expect(match.status).toBe('FULL')
    await service.join('match', carla)
    await service.join('match', admin)
    expect(statuses()).toMatchObject({ carla: 'WAITLISTED', admin: 'WAITLISTED' })

    await service.leave('match', ana)
    expect(statuses()).toMatchObject({ ana: 'CANCELLED', carla: 'CONFIRMED', admin: 'WAITLISTED' })
    expect(notices).toContainEqual(['carla', 'SEAT_AVAILABLE'])
    expect(match.status).toBe('FULL')
  })

  test('refuses newcomers when full and without waitlist', async () => {
    const { service } = setup({ waitlistEnabled: false })
    await service.join('match', ana)
    await service.join('match', beto)
    expect(await codeOf(service.join('match', carla))).toBe('MATCH_FULL')
  })

  test('joining twice keeps one seat', async () => {
    const { service, participants } = setup()
    await service.join('match', ana)
    await service.join('match', ana)
    expect(participants).toHaveLength(1)
  })

  test('raising the capacity promotes the waitlist; lowering it below is refused', async () => {
    const { service, match, statuses } = setup()
    for (const who of [ana, beto, carla]) await service.join('match', who)
    expect(await codeOf(service.update('match', admin, { maxParticipants: 1 }))).toBe(
      'CAPACITY_TOO_LOW',
    )
    await service.update('match', admin, { maxParticipants: 4 })
    expect(statuses()['carla']).toBe('CONFIRMED')
    expect(match.status).toBe('OPEN')
  })

  test.each<[MatchStatus, Date]>([
    ['CLOSED', new Date('2026-01-08T20:00:00Z')],
    ['CANCELLED', new Date('2026-01-08T20:00:00Z')],
    ['OPEN', new Date('2025-12-31T20:00:00Z')],
  ])('nobody joins a %s match starting %p', async (status, startsAt) => {
    const { service } = setup({ status, startsAt })
    expect(await codeOf(service.join('match', ana))).toBe('MATCH_NOT_OPEN')
  })
})

describe('guests', () => {
  test('respects the limit per player and leaves with their host', async () => {
    const { service, notices, statuses } = setup({ maxParticipants: 5 })
    await service.join('match', ana)
    await service.addGuest('match', ana, 'Uno')
    expect(notices).toContainEqual(['ana', 'GUEST_ADDED'])
    expect(await codeOf(service.addGuest('match', ana, 'Dos'))).toBe('GUEST_LIMIT')
    await service.leave('match', ana)
    expect(statuses()['guest:Uno']).toBe('CANCELLED')
  })

  test('only the host or an administrator removes a guest', async () => {
    const { service, participants } = setup({ maxParticipants: 5 })
    await service.addGuest('match', ana, 'Uno')
    const id = participants[0]?.id ?? ''
    expect(await codeOf(service.removeParticipant('match', id, beto))).toBe('FORBIDDEN')
    expect(await codeOf(service.removeParticipant('match', id, ana))).toBe('OK')
  })

  test('an invitation brings an outsider in as a guest, who stays if the host leaves', async () => {
    const { service, statuses, participants } = setup({ maxParticipants: 5 })
    expect(await codeOf(service.get('match', outsider))).toBe('MATCH_NOT_FOUND')
    await service.join('match', ana)
    const { token } = await service.invite('match', ana)

    await service.acceptInvitation(token, outsider)
    expect(participants.at(-1)?.invitedById).toBe('ana')
    await service.leave('match', ana)
    expect(statuses()['outsider']).toBe('CONFIRMED')
    expect(await codeOf(service.invite('match', outsider))).toBe('FORBIDDEN')
  })

  test('rejects an unknown invitation', async () => {
    const { service } = setup()
    expect(await codeOf(service.acceptInvitation('nope', outsider))).toBe('INVITATION_INVALID')
  })
})

describe('receipts', () => {
  const wallets: PaymentMethod[] = ['YAPE', 'CASH']
  const alone = { self: true, guests: [] }

  test('a seat with a price needs one, whichever way in', async () => {
    const { service, participants } = setup({ maxParticipants: 5 }, wallets)
    expect((await service.get('match', ana)).receiptMethods).toEqual(['YAPE'])
    expect(await codeOf(service.join('match', ana))).toBe('RECEIPT_REQUIRED')
    expect(await codeOf(service.addGuest('match', ana, 'Uno'))).toBe('RECEIPT_REQUIRED')
    const { token } = await service.invite('match', ana)
    expect((await service.previewInvitation(token)).receiptMethods).toEqual(['YAPE'])
    expect(await codeOf(service.acceptInvitation(token, outsider))).toBe('RECEIPT_REQUIRED')
    expect(participants).toHaveLength(0)
  })

  test('administrators, free matches and the waitlist do not need one', async () => {
    const { service, statuses } = setup({ maxParticipants: 1 }, wallets)
    expect((await service.get('match', admin)).receiptMethods).toEqual([])
    await service.join('match', admin)
    expect((await service.get('match', ana)).receiptMethods).toEqual([])
    await service.join('match', ana)
    expect(statuses()).toEqual({ admin: 'CONFIRMED', ana: 'WAITLISTED' })
    const free = setup({ pricePerPerson: '0.00' }, wallets).service
    expect(await codeOf(free.join('match', ana))).toBe('OK')
  })

  test('whoever already paid comes back without another one', async () => {
    const { service, participants } = setup({}, wallets)
    await service.signUp({ matchId: 'match' }, ana, alone)
    const own = participants[0]
    if (own) own.hasPaid = true
    await service.leave('match', ana)
    expect((await service.get('match', ana)).viewer.hasPaid).toBe(true)
    expect(await codeOf(service.join('match', ana))).toBe('OK')
  })

  test('signs up a group at once, all or nobody, and can be undone', async () => {
    const { service, statuses } = setup({ maxParticipants: 5 }, wallets)
    const group = await service.signUp({ matchId: 'match' }, ana, { self: true, guests: ['Uno'] })
    expect(group.participantIds).toHaveLength(2)
    expect(statuses()).toEqual({ ana: 'CONFIRMED', 'guest:Uno': 'CONFIRMED' })
    await service.undoSignUp('match', group.added)
    expect(statuses()).toEqual({ ana: 'CANCELLED', 'guest:Uno': 'CANCELLED' })
  })

  test('outsiders still need an invitation and bring nobody', async () => {
    const { service } = setup({ maxParticipants: 5 }, wallets)
    const { token } = await service.invite('match', ana)
    expect(await codeOf(service.signUp({ token }, outsider, { self: true, guests: ['Uno'] }))).toBe(
      'FORBIDDEN',
    )
    expect(await codeOf(service.signUp({ token }, outsider, alone))).toBe('OK')
  })
})

describe('permissions and states', () => {
  test('drafts are only visible to administrators', async () => {
    const { service } = setup({ status: 'DRAFT' })
    expect(await codeOf(service.get('match', ana))).toBe('MATCH_NOT_FOUND')
    expect(await codeOf(service.get('match', admin))).toBe('OK')
  })

  test('only administrators change a match', async () => {
    const { service } = setup()
    expect(await codeOf(service.update('match', ana, { name: 'Otro' }))).toBe('FORBIDDEN')
  })

  test.each<[MatchStatus, 'OPEN' | 'CLOSED' | 'FINISHED' | 'CANCELLED', string]>([
    ['DRAFT', 'OPEN', 'OK'],
    ['OPEN', 'CLOSED', 'OK'],
    ['CLOSED', 'FINISHED', 'OK'],
    ['OPEN', 'FINISHED', 'INVALID_STATUS'],
    ['DRAFT', 'CLOSED', 'INVALID_STATUS'],
    ['CLOSED', 'OPEN', 'OK'],
    ['FINISHED', 'CANCELLED', 'OK'],
    ['FINISHED', 'OPEN', 'INVALID_STATUS'],
    ['CANCELLED', 'OPEN', 'MATCH_OVER'],
  ])('%s to %s answers %s', async (from, status, expected) => {
    const { service } = setup({ status: from })
    expect(await codeOf(service.update('match', admin, { status }))).toBe(expected)
  })
})

describe('after the match', () => {
  test('costs can still be settled, nothing else', async () => {
    const { service, match } = setup({ status: 'FINISHED' })
    await service.update('match', admin, { reservationCost: '100', pricePerPerson: '12.50' })
    expect(match).toMatchObject({ pricePerPerson: '12.50', status: 'FINISHED' })
    expect(await codeOf(service.update('match', admin, { name: 'Otro' }))).toBe('MATCH_OVER')
    expect(await codeOf(service.update('match', ana, { pricePerPerson: '1' }))).toBe('FORBIDDEN')
  })

  test('administrators can take out whoever did not come', async () => {
    const { service, match, statuses } = setup()
    await service.join('match', ana)
    match.status = 'FINISHED'
    expect(await codeOf(service.removeParticipant('match', 'p1', beto))).toBe('FORBIDDEN')
    await service.removeParticipant('match', 'p1', admin)
    expect(statuses()).toEqual({ ana: 'CANCELLED' })
  })
})

describe('attendance and guest accounts', () => {
  test('only administrators mark a seated player after kickoff without changing capacity', async () => {
    const { service, match } = setup()
    await service.join('match', ana)
    expect(await codeOf(service.markAttendance('match', 'p1', admin, 'ATTENDED'))).toBe(
      'INVALID_ATTENDANCE',
    )
    match.startsAt = NOW
    expect(await codeOf(service.markAttendance('match', 'p1', ana, 'ATTENDED'))).toBe('FORBIDDEN')
    await service.markAttendance('match', 'p1', admin, 'ATTENDED')
    await service.markAttendance('match', 'p1', admin, 'ABSENT')
    expect((await service.get('match', ana)).confirmedCount).toBe(1)
    expect((await service.participants('match', ana))[0]?.status).toBe('ABSENT')
  })
  test('a personal guest link preserves the seat and cannot be claimed by another account', async () => {
    const { service, participants } = setup()
    await service.addGuest('match', ana, 'Leo')
    expect(await codeOf(service.invite('match', beto, 'p1'))).toBe('INVITATION_INVALID')
    const { token } = await service.invite('match', ana, 'p1')
    await service.acceptInvitation(token, outsider)
    await service.acceptInvitation(token, outsider)
    expect(participants).toHaveLength(1)
    expect(participants[0]).toMatchObject({
      id: 'p1',
      playerId: outsider.playerId,
      invitedById: ana.playerId,
    })
    expect(await codeOf(service.acceptInvitation(token, beto))).toBe('INVITATION_INVALID')
  })
})
