import { expect, test } from 'bun:test'
import { drawPlayer, HAIR_STYLES, toRuns } from './sprite'

test('joins equal neighbours and skips transparent pixels', () => {
  expect(toRuns(['.aab'], { a: 'red', b: 'blue' }, 2)).toEqual([
    { x: 1, y: 2, width: 2, color: 'red' },
    { x: 3, y: 2, width: 1, color: 'blue' },
  ])
})

test('every look stays inside the 16 pixel canvas', () => {
  for (const hairStyle of HAIR_STYLES.keys()) {
    const player = drawPlayer({
      skinTone: 0,
      hairStyle,
      hairColor: 0,
      jerseyNumber: 10,
      preferredPosition: 'GOALKEEPER',
    })
    for (const run of [...player.body, ...player.standing, ...player.kicking]) {
      expect(run.x + run.width).toBeLessThanOrEqual(16)
    }
    expect(player.numberWidth).toBe(7)
  }
})
