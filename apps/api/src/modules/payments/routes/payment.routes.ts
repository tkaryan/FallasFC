import { createPaymentSchema, RECEIPT_MAX_BYTES } from '@fallas-fc/contracts'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { createMiddleware } from 'hono/factory'
import { ApiException } from '../../../shared/api-exception'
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

  const invalidFile = () =>
    new ApiException(400, 'INVALID_FILE', 'Sube una imagen PNG, JPG o WebP de hasta 5 MB.')
  // Room for the multipart envelope around the image.
  const limit = bodyLimit({
    maxSize: RECEIPT_MAX_BYTES + 64 * 1024,
    onError: () => {
      throw invalidFile()
    },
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

  payments.post('/:paymentId/receipts', requireAuth, viewer, limit, async (c) => {
    const paymentId = parseId(c.req.param('paymentId'))
    const { file } = await c.req.parseBody()
    if (!(file instanceof File)) throw invalidFile()
    const content = new Uint8Array(await file.arrayBuffer())
    return c.json(await paymentService.uploadReceipt(paymentId, c.var.viewer, content), 201)
  })

  const receipts = new Hono().get('/:receiptId/file', requireAuth, viewer, async (c) => {
    const receiptId = parseId(c.req.param('receiptId'))
    const { content, mimeType } = await paymentService.receipt(receiptId, c.var.viewer)
    return new Response(content, {
      headers: { 'Content-Type': mimeType, 'Cache-Control': 'private, no-store' },
    })
  })

  return { matchPayments, payments, receipts }
}
