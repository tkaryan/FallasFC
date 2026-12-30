import { sql } from 'drizzle-orm'
import { check, pgTable, smallint, uuid, varchar } from 'drizzle-orm/pg-core'
import { createdAt, id, updatedAt } from './columns'
import { playerPosition } from './enums'
import { users } from './users'

/** A person who plays. Guests managed by another player have no account (`userId` is null). */
export const players = pgTable(
  'players',
  {
    id: id(),
    userId: uuid()
      .unique('players_user_unique')
      .references(() => users.id, { onDelete: 'set null' }),
    fullName: varchar({ length: 80 }).notNull(),
    nickname: varchar({ length: 30 }),
    phone: varchar({ length: 9 }),
    preferredPosition: playerPosition(),
    skinTone: smallint().notNull().default(1),
    hairStyle: smallint().notNull().default(0),
    hairColor: smallint().notNull().default(0),
    jerseyNumber: smallint(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      'players_avatar',
      sql`${table.skinTone} between 0 and 4 and ${table.hairStyle} between 0 and 4 and ${table.hairColor} between 0 and 4 and ${table.jerseyNumber} between 0 and 99`,
    ),
  ],
).enableRLS()
