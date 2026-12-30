import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import { createdAt, id, instant, updatedAt } from './columns'
import { paymentMethod, paymentValidationMode, teamRole } from './enums'
import { players } from './players'

export const teams = pgTable('teams', {
  id: id(),
  name: varchar({ length: 60 }).notNull(),
  description: varchar({ length: 500 }),
  deletedAt: instant(),
  badgePath: text(),
  primaryColor: varchar({ length: 7 }),
  secondaryColor: varchar({ length: 7 }),
  whatsappUrl: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}).enableRLS()

export const teamMembers = pgTable(
  'team_members',
  {
    id: id(),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    playerId: uuid()
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    role: teamRole().notNull().default('MEMBER'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('team_members_player_unique').on(table.teamId, table.playerId),
    index().on(table.playerId),
    uniqueIndex('team_members_single_owner')
      .on(table.teamId)
      .where(sql`${table.role} = 'OWNER'`),
  ],
).enableRLS()

export const teamSettings = pgTable(
  'team_settings',
  {
    teamId: uuid()
      .primaryKey()
      .references(() => teams.id, { onDelete: 'cascade' }),
    defaultGuestLimit: integer().notNull().default(2),
    paymentMethods: paymentMethod()
      .array()
      .notNull()
      .default(sql`'{YAPE,PLIN,CASH}'`),
    paymentValidationMode: paymentValidationMode().notNull().default('MANUAL'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [check('team_settings_guest_limit', sql`${table.defaultGuestLimit} >= 0`)],
).enableRLS()

export const teamInvitations = pgTable('team_invitations', {
  token: varchar({ length: 64 }).primaryKey(),
  teamId: uuid()
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  issuerId: uuid()
    .notNull()
    .references(() => players.id),
  expiresAt: instant().notNull(),
  acceptedById: uuid().references(() => players.id),
}).enableRLS()
