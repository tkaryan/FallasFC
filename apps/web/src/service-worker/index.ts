import { version } from '$app/env'
import { asset } from '$app/paths'
import { self } from '$app/service-worker'
import { pushPayloadSchema } from '@fallas-fc/contracts'

const prefix = 'fallas-offline:' + self.registration.scope + ':'
const cacheName = prefix + version
const offlineUrl = asset('offline.html')
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.add(offlineUrl)))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(prefix) && key !== cacheName)
            .map((key) => caches.delete(key)),
        ),
      ),
  )
})
self.addEventListener('fetch', (event) => {
  if (
    event.request.mode !== 'navigate' ||
    event.request.method !== 'GET' ||
    new URL(event.request.url).origin !== self.location.origin
  )
    return
  event.respondWith(
    fetch(event.request).catch(
      async () => (await (await caches.open(cacheName)).match(offlineUrl)) ?? Response.error(),
    ),
  )
})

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
