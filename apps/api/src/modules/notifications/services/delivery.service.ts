import type { PushSender } from '../push/push-sender'
import type { Delivery, PushRepository } from '../repositories/push.repository'

const MAX_ATTEMPTS = 5
const BATCH = 20
// Longer than a whole batch can take, so a second instance does not send it again.
const LEASE_MS = 5 * 60_000
/** A notice this old is no longer worth interrupting anyone. */
const MAX_AGE_MS = 24 * 60 * 60_000

export function createDeliveryService(
  repository: PushRepository,
  sender: PushSender,
  clock: () => Date = () => new Date(),
) {
  async function deliver(delivery: Delivery) {
    const now = clock()
    if (now.getTime() - delivery.createdAt.getTime() > MAX_AGE_MS) {
      await repository.markFailed(delivery.id, 'Expired', null)
      return
    }

    let failure: string | null = null
    let delivered = 0
    for (const subscription of delivery.subscriptions) {
      try {
        const result = await sender.send(subscription, delivery.payload)
        if (result === 'gone') await repository.removeSubscription(subscription.id)
        else delivered += 1
      } catch (error) {
        failure = error instanceof Error ? error.message : 'Unknown error'
      }
    }

    // One device reached is enough: retrying would repeat the notice on it.
    if (delivered > 0 || !failure) {
      await repository.markSent(delivery.id, now)
      return
    }
    const retryAt = new Date(now.getTime() + 2 ** delivery.attempts * 60_000)
    await repository.markFailed(
      delivery.id,
      failure,
      delivery.attempts < MAX_ATTEMPTS ? retryAt : null,
    )
  }

  return {
    async deliverPending() {
      for (const delivery of await repository.claim(clock(), BATCH, LEASE_MS)) {
        await deliver(delivery)
      }
    },
  }
}
