import type { Match, SignUp } from '@fallas-fc/contracts'
import { expect, test } from 'bun:test'
import { createEnrollmentService } from './enrollment.service'

const viewer = { userId: 'user', playerId: 'ana' }
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])
const values: SignUp = {
  self: true,
  guests: ['Uno'],
  method: 'YAPE',
  idempotencyKey: crypto.randomUUID(),
}

function setup({ declared = null as string | null, paymentFails = false } = {}) {
  const calls: string[] = []
  const service = createEnrollmentService({
    matches: {
      signUp: () => {
        calls.push('seats')
        return Promise.resolve({ matchId: 'match', participantIds: ['a', 'b'], added: ['b'] })
      },
      undoSignUp: (_, ids) => {
        calls.push(`undo ${ids.join()}`)
        return Promise.resolve()
      },
      get: (id) => Promise.resolve({ id } as Match),
    },
    payments: {
      declaredMatch: () => Promise.resolve(declared),
      declare: (_, __, { participantIds }) => {
        calls.push(`pay ${participantIds.join()}`)
        return paymentFails
          ? Promise.reject(new Error('down'))
          : Promise.resolve({ canManage: false, methods: [], debts: [], payments: [] })
      },
    },
  })
  const signUp = (receipt: Uint8Array | null = png) =>
    service.signUp({ matchId: 'match' }, viewer, values, receipt)
  return { signUp, calls }
}

test('takes the seats and pays for all of them', async () => {
  const { signUp, calls } = setup()
  expect((await signUp()).id).toBe('match')
  expect(calls).toEqual(['seats', 'pay a,b'])
})

test('without a valid image nobody gets a seat', async () => {
  const { signUp, calls } = setup()
  expect(signUp(null)).rejects.toMatchObject({ code: 'RECEIPT_REQUIRED' })
  expect(signUp(new Uint8Array([1]))).rejects.toMatchObject({ code: 'INVALID_FILE' })
  await Bun.sleep(0)
  expect(calls).toEqual([])
})

test('a payment that fails only frees the seats it took', async () => {
  const { signUp, calls } = setup({ paymentFails: true })
  expect(signUp()).rejects.toThrow('down')
  await Bun.sleep(0)
  expect(calls).toEqual(['seats', 'pay a,b', 'undo b'])
})

test('a retry changes nothing', async () => {
  const { signUp, calls } = setup({ declared: 'match' })
  await signUp()
  expect(calls).toEqual([])
})
