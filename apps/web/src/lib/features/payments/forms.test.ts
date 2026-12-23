import { describe, expect, test } from 'bun:test'
import { paymentFormSchema, toPaymentValues } from './forms'

describe('payment form', () => {
  const schema = paymentFormSchema(['a', 'b'])

  test('sends the checked participants', () => {
    const values = { ...toPaymentValues(['a', 'b'], true, 'YAPE'), b: false }
    expect(schema.parse(values)).toEqual({
      method: 'YAPE',
      operationNumber: null,
      participantIds: ['a'],
    })
  })

  test('requires at least one', () => {
    expect(schema.safeParse(toPaymentValues(['a', 'b'], false, 'CASH')).success).toBe(false)
  })
})
