import type { PublicPlayer } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, eq, exists, or } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'

const { players, teamMembers } = schema

export interface PlayerRepository {
  /** Returns the player only to themselves or to someone who shares a team with them. */
  findVisible(playerId: string, userId: string): Promise<PublicPlayer | null>
}

export function createPlayerRepository(database: Database): PlayerRepository {
  return {
    async findVisible(playerId, userId) {
      const theirs = alias(teamMembers, 'theirs')
      const mine = alias(teamMembers, 'mine')
      const me = alias(players, 'me')
      const sharesTeam = database
        .select({ id: theirs.id })
        .from(theirs)
        .innerJoin(mine, eq(mine.teamId, theirs.teamId))
        .innerJoin(me, eq(me.id, mine.playerId))
        .where(and(eq(theirs.playerId, players.id), eq(me.userId, userId)))

      const [player] = await database
        .select({
          id: players.id,
          fullName: players.fullName,
          nickname: players.nickname,
          preferredPosition: players.preferredPosition,
        })
        .from(players)
        .where(and(eq(players.id, playerId), or(eq(players.userId, userId), exists(sharesTeam))))
      return player ?? null
    },
  }
}
