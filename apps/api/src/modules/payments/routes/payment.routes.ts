import { createPaymentSchema } from '@fallas-fc/contracts'
import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { validateJson } from '../../../shared/validate-json'
import type { AuthEnv, RequireAuth } from '../../auth'
import type { ProfileService } from '../../players'
import { parseId } from '../../../shared/parse-id'
import type { PaymentService, Viewer } from '../services/payment.service'

export function createPaymentRoutes(
  requireAuth: RequireAuth,
  profileService: ProfileService,
  paymentService: PaymentService,
) {
  /** Always used after `requireAuth`. */
  const viewer = createMiddleware<AuthEnv & { Variables: { viewer: Viewer } }>(async (c, next) => {
    const { playerId } = await profileService.get(c.var.identity)
    c.set('viewer', { userId: c.var.identity.userId, playerId })
    await next()
  })

  const matchPayments = new Hono()
    .get('/:matchId/payments', requireAuth, viewer, async (c) =>
      c.json(await paymentService.board(parseId(c.req.param('matchId')), c.var.viewer)),
    )
    .post(
      '/:matchId/payments',
      requireAuth,
      viewer,
      validateJson(createPaymentSchema),
      async (c) => {
        const matchId = parseId(c.req.param('matchId'))
        const values = c.req.valid('json')
        return c.json(await paymentService.declare(matchId, c.var.viewer, values), 201)
      },
    )
    .post(
      '/:matchId/payments/manual',
      requireAuth,
      viewer,
      validateJson(createPaymentSchema),
      async (c) => {
        const matchId = parseId(c.req.param('matchId'))
        const values = c.req.valid('json')
        return c.json(await paymentService.registerManual(matchId, c.var.viewer, values), 201)
      },
    )
    .get('/:matchId/financial-summary', requireAuth, viewer, async (c) =>
      c.json(await paymentService.summary(parseId(c.req.param('matchId')), c.var.viewer)),
    )

  const payments = new Hono()
    .post('/:paymentId/confirm', requireAuth, viewer, async (c) =>
      c.json(await paymentService.confirm(parseId(c.req.param('paymentId')), c.var.viewer)),
    )
    .post('/:paymentId/request-receipt', requireAuth, viewer, async (c) =>
      c.json(await paymentService.sendBack(parseId(c.req.param('paymentId')), c.var.viewer)),
    )
    .get('/:paymentId/history', requireAuth, viewer, async (c) =>
      c.json(await paymentService.history(parseId(c.req.param('paymentId')), c.var.viewer)),
    )

  return { matchPayments, payments }
}
