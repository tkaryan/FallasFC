import { index, integer, pgTable, text, uuid, varchar } from 'drizzle-orm/pg-core'
import { createdAt, id, instant } from './columns'
import { deliveryChannel, deliveryStatus } from './enums'
import { users } from './users'

export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: varchar({ length: 60 }).notNull(),
    title: varchar({ length: 120 }).notNull(),
    body: varchar({ length: 500 }).notNull(),
    /** Path inside the app to open. */
    link: text(),
    readAt: instant(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.userId, table.createdAt)],
).enableRLS()

/** Transactional outbox: written with the business change and delivered afterwards. */
export const notificationOutbox = pgTable(
  'notification_outbox',
  {
    id: id(),
    notificationId: uuid()
      .notNull()
      .references(() => notifications.id, { onDelete: 'cascade' }),
    channel: deliveryChannel().notNull(),
    status: deliveryStatus().notNull().default('PENDING'),
    attempts: integer().notNull().default(0),
    nextAttemptAt: instant().notNull().defaultNow(),
    lastError: text(),
    sentAt: instant(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.status, table.nextAttemptAt), index().on(table.notificationId)],
).enableRLS()

export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: text().notNull().unique(),
    p256dh: text().notNull(),
    auth: text().notNull(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.userId)],
).enableRLS()
