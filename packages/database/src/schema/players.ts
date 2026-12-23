import { pgTable, uuid, varchar } from 'drizzle-orm/pg-core'
import { createdAt, id, updatedAt } from './columns'
import { playerPosition } from './enums'
import { users } from './users'

/** A person who plays. Guests managed by another player have no account (`userId` is null). */
export const players = pgTable('players', {
  id: id(),
  userId: uuid()
    .unique('players_user_unique')
    .references(() => users.id, { onDelete: 'set null' }),
  fullName: varchar({ length: 80 }).notNull(),
  nickname: varchar({ length: 30 }),
  phone: varchar({ length: 9 }),
  preferredPosition: playerPosition(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}).enableRLS()
