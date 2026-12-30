import type { Avatar, PlayerSkill, RateSkill } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { avatarColumns } from './stats.repository'

const { players, skillRatings, teamMembers, teams } = schema

export interface CardRepository {
  /** Only people with an account have a card. */
  findPlayer(playerId: string): Promise<{ name: string; avatar: Avatar } | null>
  sharedTeams(playerId: string, otherId: string): Promise<string[]>
  ratings(playerId: string): Promise<{ raterId: string; skill: PlayerSkill; score: number }[]>
  rate(playerId: string, raterId: string, rating: RateSkill): Promise<void>
}

export function createCardRepository(database: Database): CardRepository {
  return {
    async findPlayer(playerId) {
      const [player] = await database
        .select({
          name: sql<string>`coalesce(${players.nickname}, ${players.fullName})`,
          avatar: avatarColumns,
        })
        .from(players)
        .where(and(eq(players.id, playerId), isNotNull(players.userId)))
      return player ?? null
    },

    async sharedTeams(playerId, otherId) {
      const other = alias(teamMembers, 'other')
      const rows = await database
        .select({ id: teams.id })
        .from(teamMembers)
        .innerJoin(other, and(eq(other.teamId, teamMembers.teamId), eq(other.playerId, otherId)))
        .innerJoin(teams, and(eq(teams.id, teamMembers.teamId), isNull(teams.deletedAt)))
        .where(eq(teamMembers.playerId, playerId))
      return rows.map((row) => row.id)
    },

    ratings: (playerId) =>
      database
        .select({
          raterId: skillRatings.raterId,
          skill: skillRatings.skill,
          score: skillRatings.score,
        })
        .from(skillRatings)
        .where(eq(skillRatings.playerId, playerId)),

    async rate(playerId, raterId, { skill, score }) {
      await database
        .insert(skillRatings)
        .values({ playerId, raterId, skill, score })
        .onConflictDoUpdate({
          target: [skillRatings.playerId, skillRatings.raterId, skillRatings.skill],
          set: { score, updatedAt: new Date() },
        })
    },
  }
}
