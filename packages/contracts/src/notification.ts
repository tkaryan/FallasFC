import { z } from 'zod'

export const notificationSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  matchId: z.uuid().nullable(),
  readAt: z.string().nullable(),
  createdAt: z.string(),
})
export type Notification = z.infer<typeof notificationSchema>
export const notificationListSchema = z.array(notificationSchema)

export const unreadCountSchema = z.object({ count: z.number() })

/** What the browser's `PushSubscription.toJSON()` returns. */
export const pushSubscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(2000),
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}=?$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}(==)?$/),
  }),
})
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>

export const pushKeySchema = z.object({ publicKey: z.string().nullable() })
export const createdSubscriptionSchema = z.object({ id: z.uuid() })

/** Message received by the service worker. `url` is a path of the application. */
export const pushPayloadSchema = z.object({
  title: z.string(),
  body: z.string(),
  url: z.string().regex(/^\/(?!\/)/),
})
export type PushPayload = z.infer<typeof pushPayloadSchema>
