import { describe, expect, test } from 'bun:test'
import { ApiException } from '../../../shared/api-exception'
import { fakeTeamRepository } from '../../../testing/test-app'
import type { MatchRecord, MatchRepository } from '../../matches'
import type { Appearance, StatsRepository } from '../repositories/stats.repository'
import { createStatsService, mvpWinners, VOTING_HOURS } from './stats.service'

const hour = 3_600_000
const start = new Date('2027-01-02T20:00:00Z')
const end = new Date(start.getTime() + 2 * hour)
const afterEnd = new Date(end.getTime() + hour)
const afterVoting = new Date(end.getTime() + (VOTING_HOURS + 1) * hour)

const avatar = { skinTone: 1, hairStyle: 0, hairColor: 0, jerseyNumber: 9, preferredPosition: null }

const seat = (n: number, changes: Partial<Appearance> = {}): Appearance => ({
  matchId: 'match',
  matchName: 'Sábado',
  teamId: 'team',
  teamName: 'Equipo',
  avatar,
  startsAt: start,
  endsAt: end,
  participantId: `p${String(n)}`,
  playerId: `player${String(n)}`,
  name: `Jugador ${String(n)}`,
  hasAccount: true,
  attended: true,
  goals: 0,
  assists: 0,
  votes: 0,
  ...changes,
})

const viewer = (n: number) => ({ userId: `user${String(n)}`, playerId: `player${String(n)}` })

function setup(at: Date, players = [seat(1), seat(2), seat(3)], admin = false) {
  const votes = new Map<string, string>()
  const recorded: unknown[] = []
  const stats: StatsRepository = {
    appearances: () => Promise.resolve(players),
    record: (...args) => {
      recorded.push(args)
      return Promise.resolve()
    },
    vote: (voter, candidate) => {
      votes.set(voter, candidate)
      return Promise.resolve()
    },
    votes: () =>
      Promise.resolve([...votes].map(([voterId, candidateId]) => ({ voterId, candidateId }))),
  }
  const match = { id: 'match', teamId: 'team', status: 'OPEN', startsAt: start, endsAt: end }
  const service = createStatsService({
    stats,
    matches: {
      find: () => Promise.resolve(match as MatchRecord),
      participants: () =>
        Promise.resolve(players.map((p) => ({ playerId: p.playerId, status: 'CONFIRMED' }))),
    } as unknown as MatchRepository,
    teams: fakeTeamRepository({
      findForMember: (_, userId) =>
        Promise.resolve(
          userId === 'outsider' ? null : ({ role: admin ? 'ADMIN' : 'MEMBER' } as never),
        ),
    }),
    now: () => at,
  })
  return { service, votes, recorded }
}

const codeOf = async (work: Promise<unknown>) => {
  try {
    await work
  } catch (error) {
    if (error instanceof ApiException) return error.code
    throw error
  }
  return 'OK'
}

describe('MVP voting', () => {
  test('opens at the final whistle and lasts 48 hours', async () => {
    const before = setup(new Date(end.getTime() - 1))
    expect(await codeOf(before.service.vote('match', viewer(1), 'p2'))).toBe('VOTING_CLOSED')
    expect(await codeOf(setup(afterVoting).service.vote('match', viewer(1), 'p2'))).toBe(
      'VOTING_CLOSED',
    )
  })

  test('takes one vote per player, never for oneself or an outsider', async () => {
    const { service, votes } = setup(afterEnd)
    expect(await codeOf(service.vote('match', viewer(1), 'p1'))).toBe('SELF_VOTE')
    expect(await codeOf(service.vote('match', viewer(1), 'p9'))).toBe('NOT_A_PLAYER')
    expect(await codeOf(service.vote('match', viewer(8), 'p2'))).toBe('FORBIDDEN')
    await service.vote('match', viewer(1), 'p2')
    await service.vote('match', viewer(1), 'p3')
    expect([...votes]).toEqual([['p1', 'p3']])
    expect((await service.match('match', viewer(1))).voting).toMatchObject({
      myVote: 'p3',
      votes: 1,
      winners: [],
    })
  })

  test('shows the winners only once it closes, ties included', () => {
    const players = [seat(1, { votes: 2 }), seat(2, { votes: 2 }), seat(3, { votes: 1 })]
    expect(mvpWinners(players, afterEnd).size).toBe(0)
    expect([...mvpWinners(players, afterVoting)]).toEqual(['p1', 'p2'])
    expect(mvpWinners([seat(1)], afterVoting).size).toBe(0)
  })
})

describe('goals and assists', () => {
  const values = { goals: 2, assists: 1 }

  test('are recorded by each player once the match starts, and by administrators for anyone', async () => {
    const early = setup(new Date(start.getTime() - 1), undefined, true)
    expect(await codeOf(early.service.record('match', 'p1', viewer(1), values))).toBe('FORBIDDEN')

    const player = setup(afterEnd)
    await player.service.record('match', 'p1', viewer(1), values)
    expect(await codeOf(player.service.record('match', 'p2', viewer(1), values))).toBe('FORBIDDEN')
    expect(player.recorded).toEqual([['p1', values]])
    const { players } = await player.service.match('match', viewer(1))
    expect(players.map((p) => p.canEdit)).toEqual([true, false, false])

    const { service, recorded } = setup(afterEnd, undefined, true)
    expect(await codeOf(service.record('match', 'p9', viewer(1), values))).toBe('NOT_A_PLAYER')
    await service.record('match', 'p2', viewer(1), values)
    expect(recorded).toEqual([['p2', values]])
  })

  test('are locked for players when the voting closes, not for administrators', async () => {
    expect(await codeOf(setup(afterVoting).service.record('match', 'p1', viewer(1), values))).toBe(
      'FORBIDDEN',
    )
    const admin = setup(afterVoting, undefined, true)
    expect(await codeOf(admin.service.record('match', 'p1', viewer(1), values))).toBe('OK')
  })

  test('add up per player, without unregistered guests', async () => {
    const players = [
      seat(1, { goals: 2, votes: 1 }),
      seat(1, { matchId: 'other', participantId: 'p4', goals: 1, assists: 3 }),
      seat(2, { attended: false }),
      seat(3, { hasAccount: false, goals: 5 }),
    ]
    const { service } = setup(afterVoting, players)
    expect(await service.ranking('team', viewer(1))).toEqual([
      {
        playerId: 'player1',
        name: 'Jugador 1',
        isSelf: true,
        avatar,
        played: 2,
        goals: 3,
        assists: 3,
        mvps: 1,
      },
    ])
    expect(await service.player(viewer(1))).toMatchObject({ played: 2, goals: 3, mvps: 1 })
  })

  test('a match only counts as played with attendance, a goal or an assist', async () => {
    const { service } = setup(afterVoting, [seat(2, { attended: false })])
    expect(await service.player(viewer(2))).toMatchObject({ played: 0, matches: [] })
  })

  test('strangers cannot see a match', async () => {
    const { service } = setup(afterEnd)
    expect(await codeOf(service.match('match', { userId: 'outsider', playerId: 'x' }))).toBe(
      'MATCH_NOT_FOUND',
    )
  })
})
