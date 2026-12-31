import { describe, expect, test } from 'bun:test'
import {
  matchFormSchema,
  suggestedPrice,
  toMatchValues,
  signUpFormSchema,
  toSignUpValues,
} from './forms'

const filled = {
  ...toMatchValues(),
  name: 'Jueves',
  startsAt: '2026-01-08T20:00',
  endsAt: '2026-01-08T21:00',
  venueName: 'Cancha',
  reservationCost: '80',
  pricePerPerson: '8.50',
}

describe('match form', () => {
  test('reads Lima time and sends UTC', () => {
    expect(matchFormSchema.parse(filled)).toMatchObject({
      startsAt: '2026-01-09T01:00:00.000Z',
      venueUrl: null,
      paymentAccountId: null,
      maxParticipants: 14,
      guestLimit: undefined,
    })
  })

  test('suggests a price from the cost and the seats', () => {
    expect(suggestedPrice({ reservationCost: ' 100 ', maxParticipants: '14' })).toBe('7.20')
    expect(suggestedPrice({ reservationCost: '100', maxParticipants: '' })).toBeNull()
    expect(suggestedPrice({ reservationCost: '', maxParticipants: '14' })).toBeNull()
  })

  test('rejects an end before the start', () => {
    expect(matchFormSchema.safeParse({ ...filled, endsAt: '2026-01-08T19:00' }).success).toBe(false)
  })

  test.each(['', '-1', '1.234', 'gratis'])('rejects %p as price', (pricePerPerson) => {
    expect(matchFormSchema.safeParse({ ...filled, pricePerPerson }).success).toBe(false)
  })
})

describe('sign-up form', () => {
  test('sends only the guests on screen and points at the one without a name', () => {
    let count = 1
    const schema = signUpFormSchema(() => count)
    const values = { ...toSignUpValues(2, 'YAPE'), guest0: ' Ana Paz ' }
    expect(schema.parse(values)).toEqual({ method: 'YAPE', guests: ['Ana Paz'] })
    count = 2
    expect(schema.safeParse(values).error?.issues[0]?.path).toEqual(['guest1'])
  })
})
