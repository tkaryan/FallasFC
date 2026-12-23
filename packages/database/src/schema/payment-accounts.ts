import { boolean, pgTable, text, unique, uuid, varchar } from 'drizzle-orm/pg-core'
import { createdAt, id, updatedAt } from './columns'
import { walletProvider } from './enums'
import { players } from './players'
import { teams } from './teams'

/** Personal Yape or Plin account that receives the money of a match. */
export const paymentAccounts = pgTable(
  'payment_accounts',
  {
    id: id(),
    teamId: uuid()
      .notNull()
      .references(() => teams.id),
    playerId: uuid()
      .notNull()
      .references(() => players.id),
    provider: walletProvider().notNull(),
    holderName: varchar({ length: 80 }).notNull(),
    phone: varchar({ length: 9 }).notNull(),
    qrPath: text(),
    isActive: boolean().notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [unique('payment_accounts_team_unique').on(table.id, table.teamId)],
).enableRLS()
