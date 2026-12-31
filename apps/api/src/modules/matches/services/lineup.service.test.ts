import {
  saveLineupSchema,
  type Match,
  type MatchStatus,
  type SaveLineup,
} from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { createLineupService } from './lineup.service'

const viewer = { userId: 'user', playerId: 'ana' }
const spot = (y: number) => ({ participantId: crypto.randomUUID(), x: 50, y })

function setup(canManage: boolean, status: MatchStatus = 'OPEN') {
  const saved: SaveLineup[] = []
  const service = createLineupService({
    lineups: {
      find: () => Promise.resolve({ pitchSize: null, players: [] }),
      save: (_, lineup) => {
        saved.push(lineup)
        return Promise.resolve()
      },
    },
    matches: {
      get: () => Promise.resolve({ status, maxParticipants: 14, viewer: { canManage } } as Match),
    },
  })
  return { service, saved }
}

describe('lineup', () => {
  test('suggests the pitch that fits the seats', async () => {
    expect(await setup(false).service.get('match', viewer)).toMatchObject({
      pitchSize: 7,
      canEdit: false,
    })
  })

  test('only administrators arrange it, and not once cancelled', async () => {
    const lineup = { pitchSize: 5, spots: [spot(80)] }
    expect(setup(false).service.save('match', viewer, lineup)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect(setup(true, 'CANCELLED').service.save('match', viewer, lineup)).rejects.toMatchObject({
      code: 'MATCH_OVER',
    })
    const { service, saved } = setup(true)
    await service.save('match', viewer, lineup)
    expect(saved).toEqual([lineup])
  })

  test('each side has at most as many players as the pitch allows', () => {
    const side = (count: number, y: number) => Array.from({ length: count }, () => spot(y))
    const isValid = (pitchSize: number, spots: SaveLineup['spots']) =>
      saveLineupSchema.safeParse({ pitchSize, spots }).success
    expect(isValid(5, [...side(5, 80), ...side(5, 20)])).toBe(true)
    expect(isValid(5, side(6, 80))).toBe(false)
    expect(isValid(12, [])).toBe(false)
    const twice = spot(80)
    expect(isValid(5, [twice, twice])).toBe(false)
  })
})
