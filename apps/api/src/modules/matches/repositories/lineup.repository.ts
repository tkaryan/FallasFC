import type { LineupPlayer, SaveLineup } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { avatarColumns } from '../../players'
import { SEATED } from './match.repository'

const { matches, matchParticipants, players } = schema

export interface LineupRepository {
  /** Seated players, and the pitch if someone chose it. */
  find(matchId: string): Promise<{ pitchSize: number | null; players: LineupPlayer[] }>
  /** Replaces the whole lineup. Whoever no longer has a seat is ignored. */
  save(matchId: string, lineup: SaveLineup): Promise<void>
}

export function createLineupRepository(database: Database): LineupRepository {
  return {
    async find(matchId) {
      const [match] = await database
        .select({ pitchSize: matches.pitchSize })
        .from(matches)
        .where(eq(matches.id, matchId))
      const rows = await database
        .select({
          participantId: matchParticipants.id,
          name: sql<string>`coalesce(${players.nickname}, ${players.fullName})`,
          avatar: avatarColumns,
          x: matchParticipants.lineupX,
          y: matchParticipants.lineupY,
        })
        .from(matchParticipants)
        .innerJoin(players, eq(players.id, matchParticipants.playerId))
        .where(
          and(eq(matchParticipants.matchId, matchId), inArray(matchParticipants.status, SEATED)),
        )
        .orderBy(asc(matchParticipants.joinedAt), asc(matchParticipants.id))
      return {
        pitchSize: match?.pitchSize ?? null,
        players: rows.map(({ x, y, ...player }) => ({
          ...player,
          spot: x === null || y === null ? null : { x, y },
        })),
      }
    },

    save: (matchId, { pitchSize, spots }) =>
      database.transaction(async (tx) => {
        // Locks the match too, so that two administrators do not mix their lineups.
        await tx.update(matches).set({ pitchSize }).where(eq(matches.id, matchId))
        await tx
          .update(matchParticipants)
          .set({ lineupX: null, lineupY: null })
          .where(eq(matchParticipants.matchId, matchId))
        for (const { participantId, x, y } of spots) {
          await tx
            .update(matchParticipants)
            .set({ lineupX: x, lineupY: y })
            .where(
              and(
                eq(matchParticipants.id, participantId),
                eq(matchParticipants.matchId, matchId),
                inArray(matchParticipants.status, SEATED),
              ),
            )
        }
      }),
  }
}
