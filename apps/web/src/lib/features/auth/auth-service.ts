import { resolve } from '$app/paths'
import { getSupabase } from '#lib/integrations/supabase.js'

interface Credentials {
  email: string
  password: string
}

const absoluteUrl = (path: string) => new URL(path, window.location.origin).href

export async function signIn(credentials: Credentials) {
  const { error } = await getSupabase().auth.signInWithPassword(credentials)
  if (error) throw error
}

/** Returns whether the user must confirm the email before signing in. */
export async function signUp({ fullName, email, password }: Credentials & { fullName: string }) {
  const { data, error } = await getSupabase().auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: absoluteUrl(resolve('/')) },
  })
  if (error) throw error
  return { needsConfirmation: data.session === null }
}

export async function signOut() {
  // Only this device: other sessions of the user stay open.
  const { error } = await getSupabase().auth.signOut({ scope: 'local' })
  if (error) throw error
}

export async function requestPasswordReset(email: string) {
  const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
    redirectTo: absoluteUrl(resolve('/reset-password')),
  })
  if (error) throw error
}

export async function changePassword(password: string) {
  const { error } = await getSupabase().auth.updateUser({ password })
  if (error) throw error
}
