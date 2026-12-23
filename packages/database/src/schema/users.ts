import { pgTable, uuid, varchar } from 'drizzle-orm/pg-core'
import { createdAt, updatedAt } from './columns'

/** Account linked to Supabase Auth: `id` is the Auth user id, never generated here. */
export const users = pgTable('users', {
  id: uuid().primaryKey(),
  email: varchar({ length: 320 }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}).enableRLS()
