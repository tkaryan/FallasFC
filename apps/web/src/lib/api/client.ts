import { PUBLIC_API_URL } from '$app/env/public'
import { getSupabase } from '#lib/integrations/supabase.js'
import type { AppType } from '@fallas-fc/api'
import { hc } from 'hono/client'

/** Client for public endpoints. */
export const publicApi = hc<AppType>(PUBLIC_API_URL)

/** Supabase renews the token when it is about to expire. */
async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await getSupabase().auth.getSession()
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}
}

/** Client that identifies the user. */
export const api = hc<AppType>(PUBLIC_API_URL, { headers: authHeaders }).api.v1

/** For file uploads and downloads, which the typed client does not cover. */
export const fetchFile = async (path: string, init: RequestInit = {}) =>
  fetch(`${PUBLIC_API_URL}/api/v1${path}`, { ...init, headers: await authHeaders() })
