import { expect, test } from 'bun:test'
import { currentSection } from './section'

const sections = { partido: 'Partido', mvp: 'MVP' }

test.each([
  ['https://x.test/', 'partido'],
  ['https://x.test/?ver=mvp', 'mvp'],
  ['https://x.test/?ver=otra', 'partido'],
] as const)('%p shows %p', (url, expected) => {
  expect(currentSection(new URL(url), sections)).toBe(expected)
})
