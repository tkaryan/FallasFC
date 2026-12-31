import type { CreatePayment, PaymentMethod, TeamRole } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import type { MatchRecord } from '../../matches'
import type { Debtor, PaymentRecord, PaymentRepository } from '../repositories/payment.repository'
import { createPaymentService, type Viewer } from './payment.service'
import type { ReceiptStorage } from '../storage/receipt-storage'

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
  const notices: [string, string][] = []
  const hashes = new Map<string, string>()
  const files = new Map<string, Uint8Array>()
  const storage: ReceiptStorage = {
    put: (path, content) => {
      files.set(path, content)
      return Promise.resolve()
    },
    get: () => Promise.resolve(new Blob(['image'])),
  }
  const repository: PaymentRepository = {
    participants: () => Promise.resolve(participants),
    list: () => Promise.resolve(records.map((r) => ({ ...r }))),
    find: (id) => Promise.resolve(records.find((r) => r.id === id) ?? null),
    findDeclared: (payerId, key) =>
      Promise.resolve(
        records.find((r) => r.payerId === payerId && r.idempotencyKey === key)?.matchId ?? null,
      ),
    history: () => Promise.resolve([]),
    findReceipt: (id) =>
      Promise.resolve({
        paymentId: id.replace('receipt-', ''),
        storagePath: 'x',
        mimeType: 'image/png',
      }),
    locked: (matchId, work) =>
      work({
        participants,
        payments: records,
        adminPlayerIds: () => Promise.resolve(['admin']),
        notify: (playerIds, notice) => {
          for (const id of playerIds) notices.push([id, notice.type])
          return Promise.resolve()
        },
        setReviewReason: () => Promise.resolve(),
        isDuplicateImage: (sha256, paymentId) =>
          Promise.resolve((hashes.get(sha256) ?? paymentId) !== paymentId),
        addReceipt: (payment, receipt, reviewReason) => {
          hashes.set(receipt.sha256, hashes.get(receipt.sha256) ?? payment.id)
          const found = records.find((r) => r.id === payment.id)
          if (found) {
            found.status = 'REVIEW'
            found.reviewReason = reviewReason
            found.receiptIds = [...found.receiptIds, `receipt-${found.id}`]
          }
          return Promise.resolve()
        },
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
          const id = `pay-${records.length + 1}`
          records.push({
            ...values,
            id,
            matchId,
            payerName: values.payerId,
            status: confirmedById ? 'CONFIRMED' : 'REVIEW',
            verificationMethod: confirmedById ? 'MANUAL' : null,
            createdAt: new Date(),
            participantIds: allocations.map((a) => a.participantId),
            reviewReason: null,
            receiptIds: [],
            analysis: null,
          })
          return Promise.resolve(id)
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
    storage,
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
  return { service, records, notices, files }
}

const payment = (names: string[], extra: Partial<CreatePayment> = {}): CreatePayment => ({
  participantIds: names.map((name) => `p-${name}`),
  method: 'YAPE',
  idempotencyKey: crypto.randomUUID(),
  ...extra,
})

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
/** A different image each time. */
const image = () => new Uint8Array([...PNG, ...crypto.getRandomValues(new Uint8Array(16))])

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
    const board = await service.declare('match', ana, payment(['ana', 'guest']), image())
    expect(board.payments).toMatchObject([{ amount: '16.20', status: 'REVIEW' }])
    expect(board.debts.every((d) => d.status === 'REVIEW' && !d.canPay)).toBe(true)
  })

  test('needs the receipt, except in cash', async () => {
    const { service, records, notices } = setup()
    expect(await codeOf(service.declare('match', ana, payment(['ana']), null))).toBe(
      'RECEIPT_REQUIRED',
    )
    const text = new TextEncoder().encode('not an image')
    expect(await codeOf(service.declare('match', ana, payment(['ana']), text))).toBe('INVALID_FILE')
    expect(records).toHaveLength(0)

    const board = await service.declare('match', ana, payment(['ana']), image())
    expect(board.payments[0]?.receiptIds).toHaveLength(1)
    expect(notices).toEqual([['admin', 'PAYMENT_TO_REVIEW']])
    const cash = payment(['beto'], { method: 'CASH' })
    expect(await codeOf(service.declare('match', beto, cash, null))).toBe('OK')
  })

  test('a retry does not register it twice', async () => {
    const { service, records } = setup()
    const values = payment(['ana'])
    await service.declare('match', ana, values, image())
    await service.declare('match', ana, values, image())
    expect(records).toHaveLength(1)
  })

  test.each([
    ['someone else', ['beto'], 'FORBIDDEN'],
    ['the waitlist', ['waiting'], 'FORBIDDEN'],
    ['an unknown participant', ['nobody'], 'PARTICIPANT_NOT_FOUND'],
  ])('rejects paying for %s', async (_, names, code) => {
    const { service, records } = setup()
    expect(await codeOf(service.declare('match', ana, payment(names), image()))).toBe(code)
    expect(records).toHaveLength(0)
  })

  test('rejects a second payment, a disabled method and a free match', async () => {
    const { service } = setup()
    await service.declare('match', ana, payment(['ana']), image())
    expect(await codeOf(service.declare('match', ana, payment(['ana', 'guest']), image()))).toBe(
      'ALREADY_PAID',
    )
    expect(
      await codeOf(service.declare('match', beto, payment(['beto'], { method: 'PLIN' }), image())),
    ).toBe('METHOD_DISABLED')
    const free = setup({ pricePerPerson: '0.00' }).service
    expect(await codeOf(free.declare('match', ana, payment(['ana']), image()))).toBe(
      'NOTHING_TO_PAY',
    )
  })
})

describe('administration', () => {
  test('confirms, keeps operation numbers unique and can send a payment back', async () => {
    const { service } = setup()
    const operationNumber = '123456'
    await service.declare('match', ana, payment(['ana'], { operationNumber }), image())
    await service.declare('match', beto, payment(['beto'], { operationNumber }), image())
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
    await service.declare('match', beto, payment(['beto']), image())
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

describe('receipts', () => {
  const png = image()

  test('stores the image and flags one already used in another payment', async () => {
    const { service, files, notices } = setup()
    await service.declare('match', ana, payment(['ana']), image())
    await service.declare('match', beto, payment(['beto']), image())

    const first = await service.uploadReceipt('pay-1', ana, png)
    expect(first.payments[0]).toMatchObject({
      reviewReason: null,
      receiptIds: ['receipt-pay-1', 'receipt-pay-1'],
    })

    const second = await service.uploadReceipt('pay-2', beto, png)
    expect(second.payments[0]).toMatchObject({ reviewReason: 'DUPLICATED_RECEIPT' })
    expect(files.size).toBe(4)
    expect(notices).toContainEqual(['admin', 'RECEIPT_DUPLICATED'])
    expect(notices).toContainEqual(['beto', 'RECEIPT_DUPLICATED'])
  })

  test('only accepts images, from the payer or an administrator', async () => {
    const { service, files } = setup()
    await service.declare('match', ana, payment(['ana']), image())
    const text = new TextEncoder().encode('<svg onload=alert(1)>')
    expect(await codeOf(service.uploadReceipt('pay-1', ana, text))).toBe('INVALID_FILE')
    expect(await codeOf(service.uploadReceipt('pay-1', beto, png))).toBe('PAYMENT_NOT_FOUND')
    expect(files.size).toBe(1)
  })

  test('nobody else can see a receipt', async () => {
    const { service } = setup()
    await service.declare('match', ana, payment(['ana']), image())
    expect(await codeOf(service.receipt('receipt-pay-1', beto))).toBe('PAYMENT_NOT_FOUND')
    expect(await codeOf(service.receipt('receipt-pay-1', admin))).toBe('OK')
  })

  test('a new image revives a rejected payment and tells the payer the outcome', async () => {
    const { service, notices } = setup()
    await service.declare('match', ana, payment(['ana']), image())
    await service.sendBack('pay-1', admin)
    expect(notices).toContainEqual(['ana', 'PAYMENT_REJECTED'])
    const board = await service.uploadReceipt('pay-1', ana, png)
    expect(board.payments[0]?.status).toBe('REVIEW')
    await service.confirm('pay-1', admin)
    expect(notices).toContainEqual(['ana', 'PAYMENT_CONFIRMED'])
  })
})
