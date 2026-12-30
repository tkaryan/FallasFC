import { expect, test } from 'bun:test'
import { splitCost } from './match'

test.each([
  ['90', 15, '6.00'],
  ['100', 14, '7.20'],
  ['0', 10, '0.00'],
  ['80.50', 10, '8.10'],
  ['', 10, null],
  ['80', 0, null],
  ['80', Number.NaN, null],
])('splits %p among %p as %p', (cost, people, expected) => {
  expect(splitCost(cost, people)).toBe(expected)
})
