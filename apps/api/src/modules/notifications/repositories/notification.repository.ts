import type { Notification } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm'

const { notifications } = schema

/** Every operation is scoped to the user: nobody reads or changes another one's notices. */
export interface NotificationRepository {
  list(userId: string): Promise<Notification[]>
  unreadCount(userId: string): Promise<number>
  markRead(userId: string, notificationId: string): Promise<void>
  markAllRead(userId: string): Promise<void>
  remove(userId: string, notificationId: string): Promise<void>
  /** One that arrived meanwhile was not seen yet, so it stays. */
  removeRead(userId: string): Promise<void>
}

export function createNotificationRepository(database: Database): NotificationRepository {
  const unread = (userId: string) =>
    and(eq(notifications.userId, userId), isNull(notifications.readAt))

  return {
    async list(userId) {
      const rows = await database
        .select()
        .from(notifications)
        .where(eq(notifications.userId, userId))
        .orderBy(desc(notifications.createdAt))
        .limit(50)
      return rows.map((row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        matchId: row.link?.split('/matches/')[1] ?? null,
        readAt: row.readAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      }))
    },

    async unreadCount(userId) {
      const [row] = await database
        .select({ count: sql<number>`count(*)::int` })
        .from(notifications)
        .where(unread(userId))
      return row?.count ?? 0
    },

    async markRead(userId, notificationId) {
      await database
        .update(notifications)
        .set({ readAt: new Date() })
        .where(and(unread(userId), eq(notifications.id, notificationId)))
    },

    async markAllRead(userId) {
      await database.update(notifications).set({ readAt: new Date() }).where(unread(userId))
    },

    async remove(userId, notificationId) {
      await database
        .delete(notifications)
        .where(and(eq(notifications.userId, userId), eq(notifications.id, notificationId)))
    },

    async removeRead(userId) {
      await database
        .delete(notifications)
        .where(and(eq(notifications.userId, userId), isNotNull(notifications.readAt)))
    },
  }
}
