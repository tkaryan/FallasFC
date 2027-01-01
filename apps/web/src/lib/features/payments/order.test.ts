import { expect, test } from 'bun:test'
import { reviewFirst } from './order'

test('payments under review go first and the rest keep their order', () => {
  const payments = [
    { id: 'a', status: 'CONFIRMED' },
    { id: 'b', status: 'REVIEW' },
    { id: 'c', status: 'PENDING' },
    { id: 'd', status: 'REVIEW' },
  ] as const
  expect(reviewFirst(payments).map(({ id }) => id)).toEqual(['b', 'd', 'a', 'c'])
  expect(payments[0].id).toBe('a')
})
