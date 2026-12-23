import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createSupabaseTokenVerifier } from './supabase-token-verifier'
import { AuthUnavailableError, type TokenVerifier } from './token-verifier'

const ES256 = { name: 'ECDSA', namedCurve: 'P-256' } as const
const USER_ID = '11111111-1111-4111-8111-111111111111'

const generateKeys = () => crypto.subtle.generateKey(ES256, true, ['sign', 'verify'])
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

async function sign(privateKey: CryptoKey, claims: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000)
  const payload = {
    sub: USER_ID,
    email: 'jugador@example.com',
    role: 'authenticated',
    aud: 'authenticated',
    iat: now,
    exp: now + 3600,
    user_metadata: { full_name: 'Jugador Uno' },
    ...claims,
  }
  const content = `${encode({ alg: 'ES256', typ: 'JWT', kid: 'test' })}.${encode(payload)}`
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    Buffer.from(content),
  )
  return `${content}.${Buffer.from(signature).toString('base64url')}`
}

describe('Supabase token verifier', () => {
  let keys: CryptoKeyPair
  let authServer: ReturnType<typeof Bun.serve>
  let verifier: TokenVerifier

  beforeAll(async () => {
    keys = await generateKeys()
    const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey)
    authServer = Bun.serve({
      port: 0,
      routes: {
        '/auth/v1/.well-known/jwks.json': Response.json({
          keys: [{ ...jwk, kid: 'test', alg: 'ES256', use: 'sig' }],
        }),
      },
      fetch: () => new Response(null, { status: 404 }),
    })
    verifier = createSupabaseTokenVerifier({ url: authServer.url.origin, publishableKey: 'key' })
  })

  afterAll(() => authServer.stop(true))

  test('returns the identity of a valid token', async () => {
    expect(await verifier.verify(await sign(keys.privateKey))).toEqual({
      userId: USER_ID,
      email: 'jugador@example.com',
      suggestedName: 'Jugador Uno',
    })
  })

  test('ignores a malformed name instead of rejecting the account', async () => {
    const token = await sign(keys.privateKey, { user_metadata: { full_name: 7 } })
    expect(await verifier.verify(token)).toMatchObject({ suggestedName: null })
  })

  test('rejects a token signed with another key', async () => {
    const other = await generateKeys()
    expect(await verifier.verify(await sign(other.privateKey))).toBeNull()
  })

  test.each([
    ['expired', { exp: 1 }],
    ['anonymous', { role: 'anon', sub: undefined, email: undefined }],
    ['without email', { email: '' }],
  ])('rejects a token that is %s', async (_, claims) => {
    expect(await verifier.verify(await sign(keys.privateKey, claims))).toBeNull()
  })

  test('rejects text that is not a token', async () => {
    expect(await verifier.verify('not-a-token')).toBeNull()
  })

  test('reports that the Auth server is unreachable', async () => {
    const offline = createSupabaseTokenVerifier({ url: 'http://127.0.0.1:1', publishableKey: 'k' })
    const token = await sign(keys.privateKey)
    const failure = await offline.verify(token).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(AuthUnavailableError)
  })
})
