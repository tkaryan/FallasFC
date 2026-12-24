import { describe, expect, test } from 'bun:test'
import { generateRequestDetails, generateVAPIDKeys } from 'web-push'
import { isPushServiceUrl } from '../push/push-endpoint'
import type { PushSender } from '../push/push-sender'
import type { Delivery, PushRepository } from '../repositories/push.repository'
import { createDeliveryService } from './delivery.service'

const now = new Date('2027-01-01T12:00:00Z')
const keys = { p256dh: 'p', auth: 'a' }
const delivery = (changes: Partial<Delivery> = {}): Delivery => ({
  id: 'd',
  attempts: 1,
  createdAt: now,
  payload: { title: 't', body: 'b', url: '/' },
  subscriptions: [
    { id: 's1', endpoint: 'one', keys },
    { id: 's2', endpoint: 'two', keys },
  ],
  ...changes,
})

async function run(pending: Delivery, send: (endpoint: string) => Promise<'sent' | 'gone'>) {
  const log: string[] = []
  const unused = () => Promise.reject(new Error('unused'))
  const repository: PushRepository = {
    subscribe: unused,
    unsubscribe: unused,
    removeSubscription: (id) => Promise.resolve(void log.push(`remove ${id}`)),
    claim: () => Promise.resolve([pending]),
    markSent: () => Promise.resolve(void log.push('sent')),
    markFailed: (_, error, next) =>
      Promise.resolve(void log.push(`failed ${error} ${next?.toISOString() ?? 'final'}`)),
  }
  const sender: PushSender = { send: (subscription) => send(subscription.endpoint) }
  await createDeliveryService(repository, sender, () => now).deliverPending()
  return log
}

const down = () => Promise.reject(new Error('down'))

describe('push delivery', () => {
  test('is sent once one device receives it, and drops dead subscriptions', async () => {
    const log = await run(delivery(), (endpoint) =>
      endpoint === 'one' ? Promise.resolve('gone') : Promise.resolve('sent'),
    )
    expect(log).toEqual(['remove s1', 'sent'])
  })

  test('retries with a growing delay and gives up after five attempts', async () => {
    expect(await run(delivery({ attempts: 2 }), down)).toEqual([
      'failed down 2027-01-01T12:04:00.000Z',
    ])
    expect(await run(delivery({ attempts: 5 }), down)).toEqual(['failed down final'])
  })

  test('does not send a notice older than a day', async () => {
    const old = delivery({ createdAt: new Date('2026-12-30T00:00:00Z') })
    expect(await run(old, down)).toEqual(['failed Expired final'])
  })
})

describe('push endpoints', () => {
  test('accepts only the push services of browsers', () => {
    expect(isPushServiceUrl('https://fcm.googleapis.com/fcm/send/abc')).toBe(true)
    expect(isPushServiceUrl('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true)
    expect(isPushServiceUrl('https://web.push.apple.com/abc')).toBe(true)
    for (const url of [
      'http://fcm.googleapis.com/x',
      'https://localhost/x',
      'https://169.254.169.254/latest',
      'https://fcm.googleapis.com.evil.test/x',
      'https://fcm.googleapis.com:8443/x',
    ]) {
      expect(isPushServiceUrl(url)).toBe(false)
    }
  })

  test('web-push can sign and encrypt a message in this runtime', () => {
    const browser = new Bun.CryptoHasher('sha256').update('auth').digest()
    const details = generateRequestDetails(
      {
        endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
        keys: {
          p256dh: generateVAPIDKeys().publicKey,
          auth: browser.subarray(0, 16).toString('base64url'),
        },
      },
      'hello',
      { vapidDetails: { subject: 'mailto:ops@example.com', ...generateVAPIDKeys() } },
    )
    expect(details.body.length).toBeGreaterThan(0)
  })
})
