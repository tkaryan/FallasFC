import type { Avatar } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, desc, eq, inArray, isNull, lte, notInArray, sql } from 'drizzle-orm'
import { SEATED } from '../../matches'

const { matches, matchParticipants, matchStats, mvpVotes, players, teams } = schema

export const avatarColumns = {
  skinTone: players.skinTone,
  hairStyle: players.hairStyle,
  hairColor: players.hairColor,
  jerseyNumber: players.jerseyNumber,
  preferredPosition: players.preferredPosition,
}

/** One seated player of one match that already started. */
export interface Appearance {
  matchId: string
  matchName: string
  teamId: string
  teamName: string
  startsAt: Date
  endsAt: Date
  participantId: string
  playerId: string
  name: string
  avatar: Avatar
  hasAccount: boolean
  attended: boolean
  goals: number
  assists: number
  /** MVP votes received. */
  votes: number
}

export interface StatsRepository {
  /** Players who did not miss the match, keyed by participation. */
  appearances(
    scope: { matchId: string } | { teamId: string } | { playerId: string },
    now: Date,
  ): Promise<Appearance[]>
  record(participantId: string, stats: { goals: number; assists: number }): Promise<void>
  vote(voterId: string, candidateId: string): Promise<void>
  /** Votes of a match as `voter -> candidate`. */
  votes(matchId: string): Promise<{ voterId: string; candidateId: string }[]>
}

const PLAYING = SEATED.filter((status) => status !== 'ABSENT')

export function createStatsRepository(database: Database): StatsRepository {
  return {
    async appearances(scope, now) {
      const within =
        'matchId' in scope
          ? eq(matches.id, scope.matchId)
          : 'teamId' in scope
            ? eq(matches.teamId, scope.teamId)
            : inArray(
                matches.id,
                database
                  .select({ id: matchParticipants.matchId })
                  .from(matchParticipants)
                  .where(eq(matchParticipants.playerId, scope.playerId)),
              )
      const rows = await database
        .select({
          matchId: matches.id,
          matchName: matches.name,
          teamId: teams.id,
          teamName: teams.name,
          startsAt: matches.startsAt,
          endsAt: matches.endsAt,
          participantId: matchParticipants.id,
          playerId: players.id,
          name: sql<string>`coalesce(${players.nickname}, ${players.fullName})`,
          avatar: avatarColumns,
          userId: players.userId,
          status: matchParticipants.status,
          goals: sql<number>`coalesce(${matchStats.goals}, 0)`.mapWith(Number),
          assists: sql<number>`coalesce(${matchStats.assists}, 0)`.mapWith(Number),
          // Votes of whoever was later marked absent or removed do not count.
          votes: sql<number>`(
            select count(*) from mvp_votes v
            join match_participants voter on voter.id = v.voter_id
            where v.candidate_id = ${matchParticipants}.id
              and voter.status in ('CONFIRMED', 'ATTENDED')
          )`.mapWith(Number),
        })
        .from(matchParticipants)
        .innerJoin(matches, eq(matches.id, matchParticipants.matchId))
        .innerJoin(teams, and(eq(teams.id, matches.teamId), isNull(teams.deletedAt)))
        .innerJoin(players, eq(players.id, matchParticipants.playerId))
        .leftJoin(matchStats, eq(matchStats.participantId, matchParticipants.id))
        .where(
          and(
            within,
            inArray(matchParticipants.status, PLAYING),
            lte(matches.startsAt, now),
            notInArray(matches.status, ['DRAFT', 'CANCELLED']),
          ),
        )
        .orderBy(desc(matches.startsAt), matchParticipants.joinedAt)
      return rows.map(({ userId, status, ...row }) => ({
        ...row,
        hasAccount: userId !== null,
        attended: status === 'ATTENDED',
      }))
    },

    async record(participantId, stats) {
      await database
        .insert(matchStats)
        .values({ participantId, ...stats })
        .onConflictDoUpdate({
          target: matchStats.participantId,
          set: { ...stats, updatedAt: new Date() },
        })
    },

    async vote(voterId, candidateId) {
      await database
        .insert(mvpVotes)
        .values({ voterId, candidateId })
        .onConflictDoUpdate({ target: mvpVotes.voterId, set: { candidateId } })
    },

    votes: (matchId) =>
      database
        .select({ voterId: mvpVotes.voterId, candidateId: mvpVotes.candidateId })
        .from(mvpVotes)
        .innerJoin(matchParticipants, eq(matchParticipants.id, mvpVotes.voterId))
        .where(
          and(eq(matchParticipants.matchId, matchId), inArray(matchParticipants.status, PLAYING)),
        ),
  }
}
