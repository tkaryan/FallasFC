import { describe, expect, test } from 'bun:test'
import { parseEnv } from './env'

const required = {
  DATABASE_URL: 'postgres://user:top-secret@localhost:5432/db',
  SUPABASE_URL: 'https://project.supabase.test',
  SUPABASE_PUBLISHABLE_KEY: 'publishable',
}

describe('parseEnv', () => {
  test('applies development defaults', () => {
    expect(parseEnv(required)).toEqual({
      ...required,
      API_PORT: 3000,
      WEB_ORIGINS: ['http://localhost:5173'],
      RECEIPT_STORAGE: 'local',
      RECEIPTS_DIR: '.data/receipts',
      SUPABASE_RECEIPTS_BUCKET: 'receipts',
    })
  })

  test('splits the allowed origins', () => {
    const env = parseEnv({ ...required, WEB_ORIGINS: 'https://a.test, https://b.test' })
    expect(env.WEB_ORIGINS).toEqual(['https://a.test', 'https://b.test'])
  })

  test('requires the secret key only for Supabase storage', () => {
    expect(() => parseEnv({ ...required, RECEIPT_STORAGE: 'supabase' })).toThrow(/SECRET_KEY/)
  })

  test('accepts the Web Push keys together or not at all', () => {
    expect(parseEnv({ ...required, VAPID_PUBLIC_KEY: '' }).VAPID_PUBLIC_KEY).toBeUndefined()
    expect(() => parseEnv({ ...required, VAPID_PUBLIC_KEY: 'key' })).toThrow(/PRIVATE_KEY/)
  })

  test('names every invalid variable without leaking values', () => {
    const parse = () =>
      parseEnv({ ...required, DATABASE_URL: 'mysql://user:top-secret@host/db', API_PORT: 'x' })
    expect(parse).toThrow(/API_PORT, DATABASE_URL/)
    expect(parse).not.toThrow(/top-secret/)
  })
})
