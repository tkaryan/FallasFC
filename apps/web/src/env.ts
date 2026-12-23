import { building } from '$app/env'
import { defineEnvVars } from '@sveltejs/kit/env'

// Read at startup, so one build can be deployed to several environments.
const required = (name: string, isValid: (value: string) => boolean) => ({
  public: true as const,
  schema: (value: string | undefined) => {
    if (building) return ''
    if (!value || !isValid(value)) {
      throw new Error(`${name} is missing or invalid. See apps/web/.env.example`)
    }
    return value
  },
})
const isUrl = (value: string) => URL.canParse(value)

export const variables = defineEnvVars({
  PUBLIC_API_URL: required('PUBLIC_API_URL', isUrl),
  PUBLIC_SUPABASE_URL: required('PUBLIC_SUPABASE_URL', isUrl),
  PUBLIC_SUPABASE_PUBLISHABLE_KEY: required('PUBLIC_SUPABASE_PUBLISHABLE_KEY', () => true),
})
