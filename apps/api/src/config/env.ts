import { z } from 'zod'

const envSchema = z
  .object({
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    SUPABASE_URL: z.url({ protocol: /^https?$/ }),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    WEB_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((value) => value.split(',').map((origin) => origin.trim()))
      .pipe(z.array(z.url({ protocol: /^https?$/ })).min(1)),
    /** Where receipt images are kept. */
    RECEIPT_STORAGE: z.enum(['local', 'supabase']).default('local'),
    RECEIPTS_DIR: z.string().min(1).default('.data/receipts'),
    SUPABASE_SECRET_KEY: z.string().min(1).optional(),
    SUPABASE_RECEIPTS_BUCKET: z.string().min(1).default('receipts'),
  })
  .refine((env) => env.RECEIPT_STORAGE !== 'supabase' || env.SUPABASE_SECRET_KEY, {
    path: ['SUPABASE_SECRET_KEY'],
  })

export type Env = z.infer<typeof envSchema>

/** Fails fast on invalid configuration, naming variables but never their values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source)
  if (result.success) return result.data

  const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))]
  throw new Error(
    `Invalid or missing environment variables: ${names.join(', ')}. See apps/api/.env.example`,
  )
}
