import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import { createdAt, currency, id, instant, money, updatedAt } from './columns'
import {
  paymentMethod,
  paymentReviewReason,
  paymentStatus,
  receiptSource,
  verificationMethod,
} from './enums'
import { matches, matchParticipants } from './matches'
import { paymentAccounts } from './payment-accounts'
import { players } from './players'

export const payments = pgTable(
  'payments',
  {
    id: id(),
    matchId: uuid()
      .notNull()
      .references(() => matches.id),
    payerId: uuid()
      .notNull()
      .references(() => players.id),
    /** Recipient when the payment was made; null for cash. */
    paymentAccountId: uuid().references(() => paymentAccounts.id),
    /** Amount calculated by the backend. */
    amount: money().notNull(),
    currency: currency(),
    method: paymentMethod().notNull(),
    status: paymentStatus().notNull().default('PENDING'),
    reviewReason: paymentReviewReason(),
    operationNumber: varchar({ length: 40 }),
    verificationMethod: verificationMethod(),
    /** Administrator who confirmed it; null when it was automatic. */
    confirmedById: uuid().references(() => players.id),
    confirmedAt: instant(),
    /** Sent by the client so that a retried request does not create a second payment. */
    idempotencyKey: uuid().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('payments_idempotency_unique').on(table.payerId, table.idempotencyKey),
    index().on(table.matchId, table.status),
    // A duplicate goes to review, so it must be storable: only confirmed ones are unique.
    uniqueIndex('payments_confirmed_operation')
      .on(table.method, table.operationNumber)
      .where(sql`${table.status} = 'CONFIRMED'`),
    check('payments_amount', sql`${table.amount} > 0`),
    check(
      'payments_confirmation',
      sql`${table.status} <> 'CONFIRMED' or (${table.verificationMethod} is not null and ${table.confirmedAt} is not null)`,
    ),
    check(
      'payments_manual_confirmation',
      sql`${table.verificationMethod} is distinct from 'MANUAL' or ${table.confirmedById} is not null`,
    ),
  ],
).enableRLS()

/** How much of a payment covers each participant. */
export const paymentAllocations = pgTable(
  'payment_allocations',
  {
    id: id(),
    paymentId: uuid()
      .notNull()
      .references(() => payments.id),
    participantId: uuid()
      .notNull()
      .references(() => matchParticipants.id),
    amount: money().notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    unique('payment_allocations_participant_unique').on(table.paymentId, table.participantId),
    index().on(table.participantId),
    check('payment_allocations_amount', sql`${table.amount} > 0`),
  ],
).enableRLS()

export const paymentReceipts = pgTable(
  'payment_receipts',
  {
    id: id(),
    paymentId: uuid()
      .notNull()
      .references(() => payments.id),
    uploadedById: uuid()
      .notNull()
      .references(() => players.id),
    source: receiptSource().notNull(),
    /** Path in the private bucket, never a public URL. */
    storagePath: text().notNull(),
    /** Not unique: a repeated image is kept as evidence and sent to review. */
    sha256: varchar({ length: 64 }).notNull(),
    mimeType: varchar({ length: 50 }).notNull(),
    sizeBytes: integer().notNull(),
    analysis: jsonb().$type<unknown>(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.paymentId), index().on(table.sha256)],
).enableRLS()

/** Append-only audit log. */
export const paymentHistory = pgTable(
  'payment_history',
  {
    id: id(),
    paymentId: uuid()
      .notNull()
      .references(() => payments.id),
    /** Null when the system made the change. */
    actorId: uuid().references(() => players.id),
    previousStatus: paymentStatus(),
    newStatus: paymentStatus().notNull(),
    details: jsonb().$type<unknown>(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.paymentId, table.createdAt)],
).enableRLS()
