import { browser } from '$app/env'
import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined

/**
 * Supabase client, used only for authentication: data always goes through the API.
 * The session lives in the browser, so it must not be created on the server.
 */
export function getSupabase(): SupabaseClient {
  if (!browser) throw new Error('Supabase is only available in the browser')
  client ??= createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  return client
}
