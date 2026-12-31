import { isHomeSpot, saveLineupSchema, type LineupPlayer, type Spot } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { countSide, drawTeams, fitToPitch, formation, movePlayer } from './lineup'

const player = (
  spot: Spot | null = null,
  preferredPosition: LineupPlayer['avatar']['preferredPosition'] = null,
): LineupPlayer => ({
  participantId: crypto.randomUUID(),
  name: 'Jugador',
  avatar: { skinTone: 0, hairStyle: 0, hairColor: 0, jerseyNumber: null, preferredPosition },
  spot,
})
const squad = (count: number) => Array.from({ length: count }, () => player())

describe('lineup', () => {
  test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])('%p players keep to their half', (size) => {
    for (const isHome of [true, false]) {
      const spots = formation(size, isHome)
      expect(spots).toHaveLength(size)
      expect(spots.every((spot) => isHomeSpot(spot) === isHome)).toBe(true)
      expect(new Set(spots.map((spot) => `${spot.x}/${spot.y}`)).size).toBe(size)
    }
  })

  test('draws even sides that the server accepts, with a goalkeeper each', () => {
    const keepers = [player(null, 'GOALKEEPER'), player(null, 'GOALKEEPER')]
    const drawn = drawTeams([...squad(12), ...keepers], 6)
    expect([countSide(drawn, true), countSide(drawn, false)]).toEqual([6, 6])
    expect(
      drawn
        .slice(-2)
        .map(({ spot }) => spot?.y)
        .sort((a, b) => Number(a) - Number(b)),
    ).toEqual([6, 94])
    const spots = drawn.flatMap(({ participantId, spot }) =>
      spot ? [{ participantId, ...spot }] : [],
    )
    expect(saveLineupSchema.safeParse({ pitchSize: 6, spots }).success).toBe(true)
  })

  test('moves inside the lines and swaps with whoever was there', () => {
    const [placed, benched] = [player({ x: 50, y: 80 }), player()]
    const moved = movePlayer([placed, benched], placed.participantId, { x: 120, y: 99 }, 5)
    expect(moved?.[0]?.spot).toEqual({ x: 93, y: 95 })
    const swapped = movePlayer([placed, benched], benched.participantId, { x: 53, y: 82 }, 5)
    expect(swapped?.map(({ spot }) => spot)).toEqual([null, { x: 50, y: 80 }])
  })

  test('a complete side takes nobody else, and a smaller pitch benches the rest', () => {
    const side = Array.from({ length: 6 }, (_, index) => player({ x: 10 + index * 15, y: 80 }))
    const extra = player()
    expect(movePlayer([...side, extra], extra.participantId, { x: 50, y: 60 }, 6)).toBeNull()
    expect(countSide(fitToPitch(side, 5), true)).toBe(5)
  })
})
