import { describe, expect, test } from 'bun:test'
import { authorized, createTestApp, testIdentity } from '../../../testing/test-app'

const notificationId = '33333333-3333-4333-8333-333333333333'
const notExpected = () => Promise.reject(new Error('unexpected'))

function setup() {
  const calls: string[][] = []
  const app = createTestApp({
    notificationRepository: {
      list: notExpected,
      unreadCount: notExpected,
      markRead: notExpected,
      markAllRead: notExpected,
      remove: (...args) => {
        calls.push(['remove', ...args])
        return Promise.resolve()
      },
      removeRead: (...args) => {
        calls.push(['removeRead', ...args])
        return Promise.resolve()
      },
    },
  })
  const remove = (path: string, init: RequestInit = authorized) =>
    app.request(`/api/v1/notifications${path}`, { ...init, method: 'DELETE' })
  return { calls, remove }
}

describe('DELETE /api/v1/notifications', () => {
  test('removes one notice of the user', async () => {
    const { calls, remove } = setup()
    expect((await remove(`/${notificationId}`)).status).toBe(204)
    expect(calls).toEqual([['remove', testIdentity.userId, notificationId]])
  })

  test('removes only what the user already read', async () => {
    const { calls, remove } = setup()
    expect((await remove('')).status).toBe(204)
    expect(calls).toEqual([['removeRead', testIdentity.userId]])
  })

  test('answers 404 to a malformed id', async () => {
    const { calls, remove } = setup()
    expect((await remove('/otro')).status).toBe(404)
    expect(calls).toEqual([])
  })

  test('requires a session', async () => {
    const { calls, remove } = setup()
    expect((await remove('', {})).status).toBe(401)
    expect(calls).toEqual([])
  })
})
