import { pushSubscriptionSchema } from '@fallas-fc/contracts'
import { Hono } from 'hono'
import { ApiException } from '../../../shared/api-exception'
import { parseId } from '../../../shared/parse-id'
import { validateJson } from '../../../shared/validate-json'
import type { RequireAuth } from '../../auth'
import { isPushServiceUrl } from '../push/push-endpoint'
import type { NotificationRepository } from '../repositories/notification.repository'
import type { PushRepository } from '../repositories/push.repository'

export interface PushSettings {
  repository: PushRepository
  /** `null` when the server has no VAPID keys. */
  publicKey: string | null
}

export function createNotificationRoutes(
  repository: NotificationRepository,
  push: PushSettings,
  requireAuth: RequireAuth,
) {
  return new Hono()
    .get('/', requireAuth, async (c) => c.json(await repository.list(c.var.identity.userId)))
    .get('/unread-count', requireAuth, async (c) =>
      c.json({ count: await repository.unreadCount(c.var.identity.userId) }),
    )
    .get('/push-key', requireAuth, (c) => c.json({ publicKey: push.publicKey }))
    .post('/subscriptions', requireAuth, validateJson(pushSubscriptionSchema), async (c) => {
      const subscription = c.req.valid('json')
      if (!isPushServiceUrl(subscription.endpoint)) {
        throw new ApiException(400, 'UNSUPPORTED_BROWSER', 'Este navegador no es compatible.')
      }
      const id = await push.repository.subscribe(c.var.identity.userId, subscription)
      return c.json({ id }, 201)
    })
    .delete('/subscriptions/:subscriptionId', requireAuth, async (c) => {
      const id = parseId(c.req.param('subscriptionId'))
      await push.repository.unsubscribe(c.var.identity.userId, id)
      return c.body(null, 204)
    })
    .patch('/read-all', requireAuth, async (c) => {
      await repository.markAllRead(c.var.identity.userId)
      return c.body(null, 204)
    })
    .patch('/:notificationId/read', requireAuth, async (c) => {
      const id = parseId(c.req.param('notificationId'))
      await repository.markRead(c.var.identity.userId, id)
      return c.body(null, 204)
    })
    .delete('/', requireAuth, async (c) => {
      await repository.removeRead(c.var.identity.userId)
      return c.body(null, 204)
    })
    .delete('/:notificationId', requireAuth, async (c) => {
      const id = parseId(c.req.param('notificationId'))
      await repository.remove(c.var.identity.userId, id)
      return c.body(null, 204)
    })
}
