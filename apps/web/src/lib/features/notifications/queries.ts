import { api } from '#lib/api/client.js'
import { expectSuccess, readResponse } from '#lib/api/response.js'
import { notificationListSchema, unreadCountSchema } from '@fallas-fc/contracts'
import { createQuery } from '@tanstack/svelte-query'

export const notificationKeys = {
  all: ['notifications'] as const,
  list: ['notifications', 'list'] as const,
  unread: ['notifications', 'unread'] as const,
}

// Without push yet, the app asks again while it is open.
const REFRESH_MS = 60_000

export const createNotificationsQuery = () =>
  createQuery(() => ({
    queryKey: notificationKeys.list,
    queryFn: async () => readResponse(await api.notifications.$get(), notificationListSchema),
    refetchInterval: REFRESH_MS,
  }))

export const createUnreadQuery = (enabled: () => boolean) =>
  createQuery(() => ({
    queryKey: notificationKeys.unread,
    queryFn: async () =>
      readResponse(await api.notifications['unread-count'].$get(), unreadCountSchema),
    refetchInterval: REFRESH_MS,
    enabled: enabled(),
  }))

export const markAllRead = async () => expectSuccess(await api.notifications['read-all'].$patch())

export const removeNotification = async (notificationId: string) =>
  expectSuccess(await api.notifications[':notificationId'].$delete({ param: { notificationId } }))

/** Leaves the ones that are still unread. */
export const removeReadNotifications = async () => expectSuccess(await api.notifications.$delete())
