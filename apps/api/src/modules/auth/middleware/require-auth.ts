import { createMiddleware } from 'hono/factory'
import { ApiException } from '../../../shared/api-exception'
import {
  AuthUnavailableError,
  type AuthIdentity,
  type TokenVerifier,
} from '../providers/token-verifier'

export interface AuthEnv {
  Variables: { identity: AuthIdentity }
}

export type RequireAuth = ReturnType<typeof createRequireAuth>

/** Rejects requests without a valid bearer token and exposes `c.var.identity`. */
export function createRequireAuth(verifier: TokenVerifier) {
  return createMiddleware<AuthEnv>(async (c, next) => {
    const token = /^Bearer (\S+)$/i.exec(c.req.header('Authorization') ?? '')?.[1]
    const identity = token ? await verify(verifier, token) : null
    if (!identity) {
      throw new ApiException(401, 'UNAUTHENTICATED', 'Inicia sesión para continuar.')
    }

    c.set('identity', identity)
    await next()
  })
}

async function verify(verifier: TokenVerifier, token: string) {
  try {
    return await verifier.verify(token)
  } catch (error) {
    if (!(error instanceof AuthUnavailableError)) throw error
    throw new ApiException(
      503,
      'AUTH_UNAVAILABLE',
      'No pudimos comprobar tu sesión. Inténtalo de nuevo en unos minutos.',
    )
  }
}
