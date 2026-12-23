import type { CreatePayment, PaymentMethod, TeamRole } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import type { MatchRecord } from '../../matches'
import type { Debtor, PaymentRecord, PaymentRepository } from '../repositories/payment.repository'
import { createPaymentService, type Viewer } from './payment.service'

const person = (name: string): Viewer => ({ userId: `user-${name}`, playerId: name })
const admin = person('admin')
const ana = person('ana')
const beto = person('beto')

const debtor = (name: string, extra: Partial<Debtor> = {}): Debtor => ({
  id: `p-${name}`,
  playerId: name,
  name,
  invitedById: null,
  invitedByName: null,
  hasAccount: true,
  status: 'CONFIRMED',
  ...extra,
})

function setup(overrides: Partial<MatchRecord> = {}) {
  const match = {
    id: 'match',
    teamId: 'team',
    status: 'OPEN',
    currency: 'PEN',
    pricePerPerson: '8.10',
    reservationCost: '20.00',
    paymentAccountId: null,
    ...overrides,
  } as MatchRecord
  const participants = [
    debtor('ana'),
    debtor('guest', { invitedById: 'ana', hasAccount: false }),
    debtor('beto'),
    debtor('waiting', { status: 'WAITLISTED' }),
  ]
  const records: PaymentRecord[] = []
  const repository: PaymentRepository = {
    participants: () => Promise.resolve(participants),
    list: () => Promise.resolve(records.map((r) => ({ ...r }))),
    find: (id) => Promise.resolve(records.find((r) => r.id === id) ?? null),
    history: () => Promise.resolve([]),
    locked: (matchId, work) =>
      work({
        participants,
        payments: records,
        isOperationConfirmed: (method, operationNumber) =>
          Promise.resolve(
            records.some(
              (r) =>
                r.status === 'CONFIRMED' &&
                r.method === method &&
                r.operationNumber === operationNumber,
            ),
          ),
        create: ({ allocations, confirmedById, ...values }) => {
          records.push({
            ...values,
            id: `pay-${records.length + 1}`,
            matchId,
            payerName: values.payerId,
            status: confirmedById ? 'CONFIRMED' : 'REVIEW',
            verificationMethod: confirmedById ? 'MANUAL' : null,
            createdAt: new Date(),
            participantIds: allocations.map((a) => a.participantId),
          })
          return Promise.resolve()
        },
        setStatus: (payment, status) => {
          const found = records.find((r) => r.id === payment.id)
          if (found) {
            found.status = status
            found.verificationMethod = status === 'CONFIRMED' ? 'MANUAL' : null
          }
          return Promise.resolve()
        },
      }),
  }
  const roles: Record<string, TeamRole> = {
    'user-admin': 'ADMIN',
    'user-ana': 'MEMBER',
    'user-beto': 'MEMBER',
  }
  const service = createPaymentService({
    payments: repository,
    matches: { find: () => Promise.resolve(match) },
    teams: {
      findForMember: (_, userId) => {
        const role = roles[userId]
        return Promise.resolve(role ? ({ role } as never) : null)
      },
      findSettings: () =>
        Promise.resolve({
          defaultGuestLimit: 2,
          paymentMethods: ['YAPE', 'CASH'] satisfies PaymentMethod[],
          paymentValidationMode: 'MANUAL',
        }),
    },
  })
  return { service, records }
}

const payment = (names: string[], extra: Partial<CreatePayment> = {}): CreatePayment => ({
  participantIds: names.map((name) => `p-${name}`),
  method: 'YAPE',
  idempotencyKey: crypto.randomUUID(),
  ...extra,
})

const codeOf = (promise: Promise<unknown>) =>
  promise.then(
    () => 'OK',
    (error: unknown) => (error as { code: string }).code,
  )

describe('debts', () => {
  test('only seated players owe, and members see their own and their guests', async () => {
    const { service } = setup()
    const mine = await service.board('match', ana)
    expect(mine.debts.map((d) => [d.name, d.amount, d.status, d.canPay])).toEqual([
      ['ana', '8.10', 'PENDING', true],
      ['guest', '8.10', 'PENDING', true],
    ])
    expect((await service.board('match', admin)).debts.map((d) => d.name)).toEqual([
      'ana',
      'guest',
      'beto',
    ])
  })
})

describe('declaring a payment', () => {
  test('calculates the group amount without losing cents and waits for review', async () => {
    const { service } = setup()
    const board = await service.declare('match', ana, payment(['ana', 'guest']))
    expect(board.payments).toMatchObject([{ amount: '16.20', status: 'REVIEW' }])
    expect(board.debts.every((d) => d.status === 'REVIEW' && !d.canPay)).toBe(true)
  })

  test('a retry does not register it twice', async () => {
    const { service, records } = setup()
    const values = payment(['ana'])
    await service.declare('match', ana, values)
    await service.declare('match', ana, values)
    expect(records).toHaveLength(1)
  })

  test.each([
    ['someone else', ['beto'], 'FORBIDDEN'],
    ['the waitlist', ['waiting'], 'FORBIDDEN'],
    ['an unknown participant', ['nobody'], 'PARTICIPANT_NOT_FOUND'],
  ])('rejects paying for %s', async (_, names, code) => {
    const { service, records } = setup()
    expect(await codeOf(service.declare('match', ana, payment(names)))).toBe(code)
    expect(records).toHaveLength(0)
  })

  test('rejects a second payment, a disabled method and a free match', async () => {
    const { service } = setup()
    await service.declare('match', ana, payment(['ana']))
    expect(await codeOf(service.declare('match', ana, payment(['ana', 'guest'])))).toBe(
      'ALREADY_PAID',
    )
    expect(
      await codeOf(service.declare('match', beto, payment(['beto'], { method: 'PLIN' }))),
    ).toBe('METHOD_DISABLED')
    const free = setup({ pricePerPerson: '0.00' }).service
    expect(await codeOf(free.declare('match', ana, payment(['ana'])))).toBe('NOTHING_TO_PAY')
  })
})

describe('administration', () => {
  test('confirms, keeps operation numbers unique and can send a payment back', async () => {
    const { service } = setup()
    const operationNumber = '123456'
    await service.declare('match', ana, payment(['ana'], { operationNumber }))
    await service.declare('match', beto, payment(['beto'], { operationNumber }))
    expect(await codeOf(service.confirm('pay-1', ana))).toBe('FORBIDDEN')

    await service.confirm('pay-1', admin)
    expect(await codeOf(service.confirm('pay-2', admin))).toBe('DUPLICATED_OPERATION')

    const after = await service.sendBack('pay-1', admin)
    expect(after.debts.find((d) => d.name === 'ana')?.status).toBe('PENDING')
    expect(await codeOf(service.confirm('pay-1', admin))).toBe('NOT_IN_REVIEW')
  })

  test('registers cash for a guest under whoever brought them', async () => {
    const { service, records } = setup()
    const values = payment(['guest'], { method: 'CASH' })
    expect(await codeOf(service.registerManual('match', ana, values))).toBe('FORBIDDEN')
    await service.registerManual('match', admin, values)
    expect(records).toMatchObject([{ payerId: 'ana', status: 'CONFIRMED' }])
  })

  test('summarizes the money of the match', async () => {
    const { service } = setup()
    await service.registerManual('match', admin, payment(['ana', 'guest'], { method: 'CASH' }))
    await service.declare('match', beto, payment(['beto']))
    expect(await service.summary('match', admin)).toMatchObject({
      expected: '24.30',
      confirmed: '16.20',
      inReview: '8.10',
      pending: '0.00',
      balance: '-3.80',
    })
    expect(await codeOf(service.summary('match', ana))).toBe('FORBIDDEN')
  })
})
