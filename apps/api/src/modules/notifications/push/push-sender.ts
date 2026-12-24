import type { PushPayload, PushSubscriptionInput } from '@fallas-fc/contracts'
import { sendNotification, WebPushError } from 'web-push'

export interface VapidKeys {
  publicKey: string
  privateKey: string
  /** `mailto:` or `https:` address the push service can use to contact the operator. */
  subject: string
}

export interface PushSender {
  /** `gone` means the browser dropped the subscription. Other failures throw. */
  send(subscription: PushSubscriptionInput, payload: PushPayload): Promise<'sent' | 'gone'>
}

const ONE_DAY_SECONDS = 24 * 60 * 60

export function createWebPushSender(vapidDetails: VapidKeys): PushSender {
  return {
    async send(subscription, payload) {
      // Only the status is kept: the library error carries the subscription address, which must
      // not be logged or stored.
      const status = await sendNotification(subscription, JSON.stringify(payload), {
        vapidDetails,
        TTL: ONE_DAY_SECONDS,
        timeout: 10_000,
      }).then(
        () => null,
        (error: unknown) => (error instanceof WebPushError ? error.statusCode : 0),
      )
      if (status === null) return 'sent'
      if (status === 404 || status === 410) return 'gone'
      throw new Error(`Push failed: ${status === 0 ? 'network' : String(status)}`)
    },
  }
}
