import { PUBLIC_API_URL } from '$app/env/public'
import { getSupabase } from '#lib/integrations/supabase.js'
import type { AppType } from '@fallas-fc/api'
import { hc } from 'hono/client'

/** Client for public endpoints. */
export const publicApi = hc<AppType>(PUBLIC_API_URL)

/** Client that identifies the user. Supabase renews the token when it is about to expire. */
export const api = hc<AppType>(PUBLIC_API_URL, {
  headers: async (): Promise<Record<string, string>> => {
    const { data } = await getSupabase().auth.getSession()
    return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}
  },
}).api.v1
