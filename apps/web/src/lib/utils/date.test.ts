import { describe, expect, test } from 'bun:test'
import { formatDateTime, formatDay } from './date'

describe('formatDateTime', () => {
  test('converts UTC to Lima time, crossing the day boundary', () => {
    const formatted = formatDateTime('2026-12-27T01:00:00.000Z')
    expect(formatted).toContain('26')
    expect(formatted).toContain('8:00')
  })
})

test('splits the day and the month in Lima time', () => {
  expect(formatDay('2026-12-27T01:00:00.000Z')).toEqual({ day: '26', month: 'dic' })
})
