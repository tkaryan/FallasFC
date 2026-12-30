import { z } from 'zod'

// An empty line in `.env` means "not set".
const optional = z
  .string()
  .transform((value) => value || undefined)
  .optional()

const flag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true')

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
    SUPABASE_SECRET_KEY: optional,
    SUPABASE_RECEIPTS_BUCKET: z.string().min(1).default('receipts'),
    /** Reading of receipts. `none` keeps the review fully manual. */
    AI_PROVIDER: z.enum(['none', 'openrouter', 'local']).default('none'),
    OCR_PYTHON: z.string().min(1).default('python'),
    OCR_SCRIPT: z.string().min(1).default('../../experiments/receipt-ocr/receipt_ocr.py'),
    AI_MODEL: optional,
    OPENROUTER_API_KEY: optional,
    AI_AUTO_CONFIRM: flag,
    AI_DAILY_LIMIT: z.coerce.number().int().min(1).default(50),
    /** Free models may keep what they receive: only fictitious receipts are allowed. */
    AI_TEST_DATA_ONLY: flag,
    /** Web Push. Without the three values, notices are only shown inside the app. */
    VAPID_PUBLIC_KEY: optional,
    VAPID_PRIVATE_KEY: optional,
    VAPID_SUBJECT: z
      .union([z.literal(''), z.url({ protocol: /^(mailto|https)$/ })])
      .transform((value) => value || undefined)
      .optional(),
  })
  .refine((env) => env.RECEIPT_STORAGE !== 'supabase' || env.SUPABASE_SECRET_KEY, {
    path: ['SUPABASE_SECRET_KEY'],
  })
  .superRefine((env, context) => {
    if (env.AI_PROVIDER === 'openrouter') {
      const require = (name: string, message: string) => {
        context.addIssue({ code: 'custom', path: [name], message })
      }
      if (!env.OPENROUTER_API_KEY) require('OPENROUTER_API_KEY', 'Required')
      if (!env.AI_MODEL) require('AI_MODEL', 'Required')
      if (env.AI_MODEL?.endsWith(':free') && !env.AI_TEST_DATA_ONLY) {
        require('AI_TEST_DATA_ONLY', 'Required for free models')
      }
    }
  })
  .superRefine((env, context) => {
    const names = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'] as const
    const missing = names.filter((name) => !env[name])
    if (missing.length === 0 || missing.length === names.length) return
    for (const name of missing) {
      context.addIssue({ code: 'custom', path: [name], message: 'Required for Web Push' })
    }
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
