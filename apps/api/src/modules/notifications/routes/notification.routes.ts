import { Hono } from 'hono'
import { parseId } from '../../../shared/parse-id'
import type { RequireAuth } from '../../auth'
import type { NotificationRepository } from '../repositories/notification.repository'

export function createNotificationRoutes(
  repository: NotificationRepository,
  requireAuth: RequireAuth,
) {
  return new Hono()
    .get('/', requireAuth, async (c) => c.json(await repository.list(c.var.identity.userId)))
    .get('/unread-count', requireAuth, async (c) =>
      c.json({ count: await repository.unreadCount(c.var.identity.userId) }),
    )
    .patch('/read-all', requireAuth, async (c) => {
      await repository.markAllRead(c.var.identity.userId)
      return c.body(null, 204)
    })
    .patch('/:notificationId/read', requireAuth, async (c) => {
      const id = parseId(c.req.param('notificationId'))
      await repository.markRead(c.var.identity.userId, id)
      return c.body(null, 204)
    })
}
