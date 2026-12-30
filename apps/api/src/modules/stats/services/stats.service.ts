import type { MatchStats, PlayerStats, Ranking, RecordStats } from '@fallas-fc/contracts'
import { ApiException } from '../../../shared/api-exception'
import type { MatchRepository } from '../../matches'
import type { TeamRepository } from '../../teams'
import type { Appearance, StatsRepository } from '../repositories/stats.repository'

export const VOTING_HOURS = 48

export interface StatsViewer {
  userId: string
  playerId: string
}

export interface StatsService {
  match(matchId: string, viewer: StatsViewer): Promise<MatchStats>
  record(
    matchId: string,
    participantId: string,
    viewer: StatsViewer,
    stats: RecordStats,
  ): Promise<void>
  vote(matchId: string, viewer: StatsViewer, participantId: string): Promise<void>
  /** The caller has already checked that the viewer belongs to the team. */
  ranking(teamId: string, viewer: StatsViewer): Promise<Ranking>
  player(viewer: StatsViewer): Promise<PlayerStats>
}

export interface StatsServiceDependencies {
  stats: StatsRepository
  matches: MatchRepository
  teams: TeamRepository
  now?: () => Date
}

const closesAt = (endsAt: Date) => new Date(endsAt.getTime() + VOTING_HOURS * 60 * 60_000)

/** Participations that won their match: the most voted once the voting is over, ties included. */
export function mvpWinners(appearances: Appearance[], now: Date): Set<string> {
  const best = new Map<string, number>()
  for (const a of appearances) best.set(a.matchId, Math.max(best.get(a.matchId) ?? 0, a.votes))
  return new Set(
    appearances
      .filter((a) => a.votes > 0 && a.votes === best.get(a.matchId) && closesAt(a.endsAt) <= now)
      .map((a) => a.participantId),
  )
}

/** Being in the list is not playing: attendance, a goal or an assist proves it. */
const played = (a: Appearance) => a.attended || a.goals > 0 || a.assists > 0

export function totals(appearances: Appearance[], winners: Set<string>) {
  return {
    played: appearances.filter(played).length,
    goals: appearances.reduce((sum, a) => sum + a.goals, 0),
    assists: appearances.reduce((sum, a) => sum + a.assists, 0),
    mvps: appearances.filter((a) => winners.has(a.participantId)).length,
  }
}

const fail = (status: 403 | 404 | 409, code: string, message: string) =>
  new ApiException(status, code, message)

export function createStatsService({
  stats,
  matches,
  teams,
  now = () => new Date(),
}: StatsServiceDependencies): StatsService {
  /** Members see their team's matches; anyone else only those they are signed up for. */
  async function load(matchId: string, viewer: StatsViewer) {
    const match = await matches.find(matchId)
    const notFound = fail(404, 'MATCH_NOT_FOUND', 'No encontramos este partido.')
    if (!match) throw notFound
    const [membership, participants] = await Promise.all([
      teams.findForMember(match.teamId, viewer.userId),
      matches.participants(matchId),
    ])
    const signedUp = participants.some(
      (p) => p.playerId === viewer.playerId && p.status !== 'CANCELLED',
    )
    const canManage = membership?.role === 'OWNER' || membership?.role === 'ADMIN'
    if ((!membership && !signedUp) || (match.status === 'DRAFT' && !canManage)) throw notFound

    const at = now()
    const players = await stats.appearances({ matchId }, at)
    const own = players.find((p) => p.playerId === viewer.playerId)
    const byTime: MatchStats['voting']['state'] =
      at < match.endsAt ? 'NOT_OPEN' : at < closesAt(match.endsAt) ? 'OPEN' : 'CLOSED'
    const counts = match.status !== 'CANCELLED' && match.status !== 'DRAFT'
    const state: MatchStats['voting']['state'] = counts ? byTime : 'NOT_OPEN'
    return {
      match,
      players,
      own,
      at,
      /** Players fix their own numbers until the voting closes; administrators, always. */
      canEdit: (playerId: string) =>
        counts &&
        match.startsAt <= at &&
        (canManage || (playerId === viewer.playerId && at < closesAt(match.endsAt))),
      state,
    }
  }

  return {
    async match(matchId, viewer) {
      const { match, players, own, at, canEdit, state } = await load(matchId, viewer)
      const votes = await stats.votes(matchId)
      const canVote = state === 'OPEN' && own !== undefined
      return {
        players: players.map((p) => ({
          participantId: p.participantId,
          name: p.name,
          isSelf: p.playerId === viewer.playerId,
          goals: p.goals,
          assists: p.assists,
          avatar: p.avatar,
          canEdit: canEdit(p.playerId),
          canVoteFor: canVote && p.participantId !== own.participantId,
        })),
        voting: {
          state,
          opensAt: match.endsAt.toISOString(),
          closesAt: closesAt(match.endsAt).toISOString(),
          canVote,
          myVote: votes.find((v) => v.voterId === own?.participantId)?.candidateId ?? null,
          votes: votes.length,
          winners: [...mvpWinners(players, at)],
        },
      }
    },

    async record(matchId, participantId, viewer, values) {
      const { players, canEdit } = await load(matchId, viewer)
      const target = players.find((p) => p.participantId === participantId)
      if (!target) throw fail(409, 'NOT_A_PLAYER', 'Esa persona no jugó este partido.')
      if (!canEdit(target.playerId)) {
        throw fail(
          403,
          'FORBIDDEN',
          'Solo puedes registrar tus datos, y hasta que cierre la votación.',
        )
      }
      await stats.record(participantId, values)
    },

    async vote(matchId, viewer, participantId) {
      const { players, own, state } = await load(matchId, viewer)
      if (state !== 'OPEN') {
        throw fail(409, 'VOTING_CLOSED', 'La votación no está abierta.')
      }
      if (!own) throw fail(403, 'FORBIDDEN', 'Solo votan quienes jugaron este partido.')
      if (participantId === own.participantId) {
        throw fail(409, 'SELF_VOTE', 'No puedes votar por ti.')
      }
      if (!players.some((p) => p.participantId === participantId)) {
        throw fail(409, 'NOT_A_PLAYER', 'Esa persona no jugó este partido.')
      }
      await stats.vote(own.participantId, participantId)
    },

    async ranking(teamId, viewer) {
      const at = now()
      const appearances = await stats.appearances({ teamId }, at)
      const winners = mvpWinners(appearances, at)
      // A guest without an account is a new person in every match, so is left out.
      const byPlayer = new Map<string, [Appearance, ...Appearance[]]>()
      for (const a of appearances.filter((a) => a.hasAccount)) {
        const previous = byPlayer.get(a.playerId)
        if (previous) previous.push(a)
        else byPlayer.set(a.playerId, [a])
      }
      return [...byPlayer]
        .map(([playerId, own]) => ({
          playerId,
          name: own[0].name,
          isSelf: playerId === viewer.playerId,
          avatar: own[0].avatar,
          ...totals(own, winners),
        }))
        .filter((row) => row.played > 0 || row.mvps > 0)
        .sort(
          (a, b) =>
            b.goals - a.goals ||
            b.assists - a.assists ||
            b.mvps - a.mvps ||
            a.name.localeCompare(b.name, 'es'),
        )
    },

    async player(viewer) {
      const at = now()
      const appearances = await stats.appearances({ playerId: viewer.playerId }, at)
      // Winners depend on everyone in the match, not only on the viewer.
      const winners = mvpWinners(appearances, at)
      const own = appearances.filter(
        (a) => a.playerId === viewer.playerId && (played(a) || winners.has(a.participantId)),
      )
      return {
        ...totals(own, winners),
        matches: own.map((a) => ({
          matchId: a.matchId,
          matchName: a.matchName,
          teamName: a.teamName,
          startsAt: a.startsAt.toISOString(),
          goals: a.goals,
          assists: a.assists,
          mvp: winners.has(a.participantId),
        })),
      }
    },
  }
}
