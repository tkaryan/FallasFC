import { schema, type Database } from '@fallas-fc/database'
import { and, inArray, isNotNull } from 'drizzle-orm'

const { notificationOutbox, notifications, players, pushSubscriptions } = schema

export interface Notice {
  type: string
  title: string
  body: string
  matchId: string
}

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]

/**
 * Writes the notice inside the transaction of the change it reports, so one never exists without
 * the other. Guests without an account receive nothing.
 */
export async function notifyPlayers(tx: Transaction, playerIds: string[], notice: Notice) {
  if (playerIds.length === 0) return
  const recipients = await tx
    .select({ userId: players.userId })
    .from(players)
    .where(and(inArray(players.id, playerIds), isNotNull(players.userId)))
  const rows = recipients.flatMap(({ userId }) =>
    userId
      ? {
          userId,
          type: notice.type,
          title: notice.title.slice(0, 120),
          body: notice.body.slice(0, 500),
          link: `/matches/${notice.matchId}`,
        }
      : [],
  )
  if (rows.length === 0) return
  const created = await tx
    .insert(notifications)
    .values(rows)
    .returning({ id: notifications.id, userId: notifications.userId })

  // A delivery is queued only for users who asked for push on some device.
  const subscribed = await tx
    .selectDistinct({ userId: pushSubscriptions.userId })
    .from(pushSubscriptions)
    .where(
      inArray(
        pushSubscriptions.userId,
        created.map((row) => row.userId),
      ),
    )
  const pending = created
    .filter((row) => subscribed.some(({ userId }) => userId === row.userId))
    .map((row) => ({ notificationId: row.id, channel: 'WEB_PUSH' as const }))
  if (pending.length > 0) await tx.insert(notificationOutbox).values(pending)
}
