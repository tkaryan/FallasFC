import { self } from '$app/service-worker'
import { pushPayloadSchema } from '@fallas-fc/contracts'

// Only push notices for now: offline support arrives with the PWA phase.

self.addEventListener('push', (event) => {
  const payload = pushPayloadSchema.safeParse(event.data?.json())
  if (!payload.success) return
  const { title, body, url } = payload.data
  event.waitUntil(self.registration.showNotification(title, { body, data: { url } }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = pushPayloadSchema.pick({ url: true }).safeParse(event.notification.data)
  event.waitUntil(self.clients.openWindow(data.success ? data.data.url : '/'))
})
