import { api } from '#lib/api/client.js'
import { expectSuccess, readResponse } from '#lib/api/response.js'
import {
  createdSubscriptionSchema,
  pushKeySchema,
  pushSubscriptionSchema,
} from '@fallas-fc/contracts'

export type PushState = 'unsupported' | 'unavailable' | 'blocked' | 'off' | 'on'

const isSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

const publicKey = async () =>
  (await readResponse(await api.notifications['push-key'].$get(), pushKeySchema)).publicKey

async function save(subscription: PushSubscription) {
  const json = pushSubscriptionSchema.parse(subscription.toJSON())
  return readResponse(
    await api.notifications.subscriptions.$post({ json }),
    createdSubscriptionSchema,
  )
}

export async function readPushState(): Promise<PushState> {
  if (!isSupported()) return 'unsupported'
  if (!(await publicKey())) return 'unavailable'
  if (Notification.permission === 'denied') return 'blocked'
  return (await currentSubscription()) ? 'on' : 'off'
}

/** Must run from a click: browsers only ask for permission then. */
export async function enablePush(): Promise<void> {
  if ((await Notification.requestPermission()) !== 'granted') return
  const applicationServerKey = await publicKey()
  if (!applicationServerKey) return
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey,
  })
  await save(subscription)
}

export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription()
  if (!subscription) return
  // Registering again is how the browser learns the id of its own subscription.
  const { id } = await save(subscription)
  await expectSuccess(
    await api.notifications.subscriptions[':subscriptionId'].$delete({
      param: { subscriptionId: id },
    }),
  )
  await subscription.unsubscribe()
}

/**
 * On sign-out, so the next person on this browser gets nobody else's notices. It only touches the
 * browser: the server drops the subscription when the push service reports it gone.
 */
export async function forgetPush(): Promise<void> {
  if (!isSupported()) return
  await (await currentSubscription())?.unsubscribe()
}
