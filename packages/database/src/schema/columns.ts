import { numeric, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'

export const id = () => uuid().primaryKey().defaultRandom()

/** Instant stored in UTC. */
export const instant = () => timestamp({ withTimezone: true })

export const createdAt = () => instant().notNull().defaultNow()

export const updatedAt = () =>
  instant()
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date())

/** Amount in the currency's main unit. Drizzle returns it as a string to keep precision. */
export const money = () => numeric({ precision: 12, scale: 2 })

export const currency = () => varchar({ length: 3 }).notNull().default('PEN')
