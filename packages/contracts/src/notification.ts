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
