import { getSupabase } from '#lib/integrations/supabase.js'

type SessionStatus = 'loading' | 'authenticated' | 'anonymous'

/** Session of the current user. Stays `loading` on the server. */
class Session {
  #userId = $state<string | null>()

  get status(): SessionStatus {
    if (this.#userId === undefined) return 'loading'
    return this.#userId ? 'authenticated' : 'anonymous'
  }

  /** Follows Supabase, including sign-outs from other tabs. Returns how to stop. */
  start(onUserChange: () => void): () => void {
    const { data } = getSupabase().auth.onAuthStateChange((_, current) => {
      const userId = current?.user.id ?? null
      if (userId === this.#userId) return
      this.#userId = userId
      onUserChange()
    })
    return () => {
      data.subscription.unsubscribe()
    }
  }
}

export const session = new Session()
