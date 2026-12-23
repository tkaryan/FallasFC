export interface AuthIdentity {
  userId: string
  email: string
  /** Name given at sign-up. Chosen by the user, so it is unvalidated. */
  suggestedName: string | null
}

export interface TokenVerifier {
  /**
   * Resolves to `null` when the token is not valid.
   * Rejects with `AuthUnavailableError` when it could not be checked.
   */
  verify(token: string): Promise<AuthIdentity | null>
}

export class AuthUnavailableError extends Error {
  override name = 'AuthUnavailableError'
}
