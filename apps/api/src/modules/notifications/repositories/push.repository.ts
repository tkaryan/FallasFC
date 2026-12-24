import type { PushPayload, PushSubscriptionInput } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, asc, eq, inArray, lte } from 'drizzle-orm'

const { notificationOutbox, notifications, pushSubscriptions } = schema

export interface Delivery {
  id: string
  /** Attempts including the current one. */
  attempts: number
  createdAt: Date
  payload: PushPayload
  subscriptions: (PushSubscriptionInput & { id: string })[]
}

export interface PushRepository {
  /** A browser belongs to whoever registered it last. */
  subscribe(userId: string, subscription: PushSubscriptionInput): Promise<string>
  unsubscribe(userId: string, subscriptionId: string): Promise<void>
  removeSubscription(subscriptionId: string): Promise<void>
  /** Takes due deliveries and hides them from other workers for the lease. */
  claim(now: Date, limit: number, leaseMs: number): Promise<Delivery[]>
  markSent(deliveryId: string, now: Date): Promise<void>
  /** Without a next attempt the delivery is abandoned. */
  markFailed(deliveryId: string, error: string, nextAttemptAt: Date | null): Promise<void>
}

export function createPushRepository(database: Database): PushRepository {
  return {
    async subscribe(userId, { endpoint, keys }) {
      const [row] = await database
        .insert(pushSubscriptions)
        .values({ userId, endpoint, ...keys })
        .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId, ...keys } })
        .returning({ id: pushSubscriptions.id })
      if (!row) throw new Error('Subscription was not saved')
      return row.id
    },

    async unsubscribe(userId, subscriptionId) {
      await database
        .delete(pushSubscriptions)
        .where(and(eq(pushSubscriptions.id, subscriptionId), eq(pushSubscriptions.userId, userId)))
    },

    async removeSubscription(subscriptionId) {
      await database.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscriptionId))
    },

    claim: (now, limit, leaseMs) =>
      database.transaction(async (tx) => {
        const due = await tx
          .select()
          .from(notificationOutbox)
          .where(
            and(
              eq(notificationOutbox.status, 'PENDING'),
              lte(notificationOutbox.nextAttemptAt, now),
            ),
          )
          .orderBy(asc(notificationOutbox.nextAttemptAt))
          .limit(limit)
          .for('update', { skipLocked: true })

        const claimed: Delivery[] = []
        for (const entry of due) {
          const attempts = entry.attempts + 1
          await tx
            .update(notificationOutbox)
            .set({ attempts, nextAttemptAt: new Date(now.getTime() + leaseMs) })
            .where(eq(notificationOutbox.id, entry.id))
          const [notice] = await tx
            .select()
            .from(notifications)
            .where(inArray(notifications.id, [entry.notificationId]))
          if (!notice) continue
          const devices = await tx
            .select()
            .from(pushSubscriptions)
            .where(eq(pushSubscriptions.userId, notice.userId))
          claimed.push({
            id: entry.id,
            attempts,
            createdAt: entry.createdAt,
            payload: { title: notice.title, body: notice.body, url: notice.link ?? '/' },
            subscriptions: devices.map((device) => ({
              id: device.id,
              endpoint: device.endpoint,
              keys: { p256dh: device.p256dh, auth: device.auth },
            })),
          })
        }
        return claimed
      }),

    async markSent(deliveryId, now) {
      await database
        .update(notificationOutbox)
        .set({ status: 'SENT', sentAt: now, lastError: null })
        .where(eq(notificationOutbox.id, deliveryId))
    },

    async markFailed(deliveryId, error, nextAttemptAt) {
      await database
        .update(notificationOutbox)
        .set({ lastError: error, ...(nextAttemptAt ? { nextAttemptAt } : { status: 'FAILED' }) })
        .where(eq(notificationOutbox.id, deliveryId))
    },
  }
}
