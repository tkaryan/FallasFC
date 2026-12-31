import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import { createdAt, currency, id, instant, money, updatedAt } from './columns'
import { matchStatus, participantStatus, paymentValidationMode } from './enums'
import { paymentAccounts } from './payment-accounts'
import { players } from './players'
import { teams } from './teams'

export const matches = pgTable(
  'matches',
  {
    id: id(),
    teamId: uuid()
      .notNull()
      .references(() => teams.id),
    name: varchar({ length: 80 }).notNull(),
    status: matchStatus().notNull().default('DRAFT'),
    startsAt: instant().notNull(),
    endsAt: instant().notNull(),
    venueName: varchar({ length: 120 }).notNull(),
    venueUrl: text(),
    currency: currency(),
    reservationCost: money().notNull(),
    pricePerPerson: money().notNull(),
    maxParticipants: integer().notNull(),
    guestLimit: integer().notNull(),
    waitlistEnabled: boolean().notNull().default(true),
    paymentValidationMode: paymentValidationMode().notNull().default('MANUAL'),
    organizerId: uuid()
      .notNull()
      .references(() => players.id),
    paymentAccountId: uuid(),
    /** Players per side; null until someone chooses the pitch. */
    pitchSize: integer(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index().on(table.teamId, table.startsAt),
    // The composite key guarantees that the recipient belongs to the same team.
    foreignKey({
      name: 'matches_payment_account_fk',
      columns: [table.paymentAccountId, table.teamId],
      foreignColumns: [paymentAccounts.id, paymentAccounts.teamId],
    }),
    check('matches_schedule', sql`${table.endsAt} > ${table.startsAt}`),
    check('matches_amounts', sql`${table.reservationCost} >= 0 and ${table.pricePerPerson} >= 0`),
    check('matches_pitch_size', sql`${table.pitchSize} between 5 and 11`),
    check('matches_limits', sql`${table.maxParticipants} > 0 and ${table.guestLimit} >= 0`),
  ],
).enableRLS()

export const matchParticipants = pgTable(
  'match_participants',
  {
    id: id(),
    matchId: uuid()
      .notNull()
      .references(() => matches.id),
    playerId: uuid()
      .notNull()
      .references(() => players.id),
    /** Player who brought this guest; null when the player signed up on their own. */
    invitedById: uuid().references(() => players.id),
    status: participantStatus().notNull(),
    /** Defines the order of the waitlist. */
    joinedAt: createdAt(),
    cancelledAt: instant(),
    /** Place on the pitch, in percentages; null on the bench. */
    lineupX: integer(),
    lineupY: integer(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('match_participants_player_unique').on(table.matchId, table.playerId),
    index().on(table.matchId, table.status, table.joinedAt),
    index().on(table.playerId),
    check(
      'match_participants_lineup',
      sql`(${table.lineupX} is null) = (${table.lineupY} is null) and ${table.lineupX} between 0 and 100 and ${table.lineupY} between 0 and 100`,
    ),
    check('match_participants_inviter', sql`${table.invitedById} <> ${table.playerId}`),
  ],
).enableRLS()

export const invitations = pgTable(
  'invitations',
  {
    id: id(),
    matchId: uuid()
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    participantId: uuid().references(() => matchParticipants.id, { onDelete: 'cascade' }),
    token: varchar({ length: 64 }).notNull().unique(),
    createdById: uuid()
      .notNull()
      .references(() => players.id),
    expiresAt: instant().notNull(),
    revokedAt: instant(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.matchId)],
).enableRLS()
