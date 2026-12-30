import { sql } from 'drizzle-orm'
import { check, pgTable, smallint, uuid } from 'drizzle-orm/pg-core'
import { createdAt, updatedAt } from './columns'
import { matchParticipants } from './matches'

/** Keyed by participation, so a guest keeps them when an account is linked. */
export const matchStats = pgTable(
  'match_stats',
  {
    participantId: uuid()
      .primaryKey()
      .references(() => matchParticipants.id, { onDelete: 'cascade' }),
    goals: smallint().notNull().default(0),
    assists: smallint().notNull().default(0),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      'match_stats_range',
      sql`${table.goals} between 0 and 30 and ${table.assists} between 0 and 30`,
    ),
  ],
).enableRLS()

/** One vote per participation; voting again replaces it. */
export const mvpVotes = pgTable(
  'mvp_votes',
  {
    voterId: uuid()
      .primaryKey()
      .references(() => matchParticipants.id, { onDelete: 'cascade' }),
    candidateId: uuid()
      .notNull()
      .references(() => matchParticipants.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (table) => [check('mvp_votes_not_self', sql`${table.voterId} <> ${table.candidateId}`)],
).enableRLS()
