import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js'
import { z } from 'zod'
import { AuthUnavailableError, type TokenVerifier } from './token-verifier'

const claimsSchema = z.object({
  sub: z.uuid(),
  email: z.email(),
  // The legacy publishable key is also a signed token, with the role `anon`.
  role: z.literal('authenticated'),
  user_metadata: z.object({ full_name: z.string().optional().catch(undefined) }).optional(),
})

export interface SupabaseConfig {
  url: string
  publishableKey: string
}

export function createSupabaseTokenVerifier({
  url,
  publishableKey,
}: SupabaseConfig): TokenVerifier {
  const supabase = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  return {
    async verify(token) {
      // Checks the signature locally with the project's cached public keys; projects that
      // still sign with a shared secret are checked against the Auth server.
      const { data, error } = await supabase.auth.getClaims(token)
      if (isAuthRetryableFetchError(error)) {
        throw new AuthUnavailableError('Supabase Auth is not reachable')
      }

      const claims = claimsSchema.safeParse(data?.claims)
      if (error || !claims.success) return null

      return {
        userId: claims.data.sub,
        email: claims.data.email,
        suggestedName: claims.data.user_metadata?.full_name ?? null,
      }
    },
  }
}
