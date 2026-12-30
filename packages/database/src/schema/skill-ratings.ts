import { sql } from 'drizzle-orm'
import { check, index, pgTable, primaryKey, smallint, uuid } from 'drizzle-orm/pg-core'
import { updatedAt } from './columns'
import { playerSkill } from './enums'
import { players } from './players'

/** Opinions from 1 to 5, kept apart from facts such as goals. Players also rate themselves. */
export const skillRatings = pgTable(
  'skill_ratings',
  {
    playerId: uuid()
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    raterId: uuid()
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    skill: playerSkill().notNull(),
    score: smallint().notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [
    primaryKey({ columns: [table.playerId, table.raterId, table.skill] }),
    index().on(table.raterId),
    check('skill_ratings_range', sql`${table.score} between 1 and 5`),
  ],
).enableRLS()
