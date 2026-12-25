/**
 * Sends one image to the configured model and prints what it reads, to compare models before
 * switching. With a free model, use fictitious receipts only.
 */
import { z } from 'zod'
import { createOpenRouterAnalyzer, detectImageType } from '../modules/payments'

// Only what this check needs: the database or storage settings do not matter here.
const settings = z
  .object({
    OPENROUTER_API_KEY: z.string().min(1),
    AI_MODEL: z.string().min(1),
    AI_TEST_DATA_ONLY: z.string().optional(),
  })
  .refine((env) => !env.AI_MODEL.endsWith(':free') || env.AI_TEST_DATA_ONLY === 'true', {
    path: ['AI_TEST_DATA_ONLY'],
  })
  .safeParse(process.env)

const path = process.argv[2]
if (!path || !settings.success) {
  const missing = settings.error?.issues.map((issue) => String(issue.path[0])) ?? []
  console.error('Usage: bun run ai:check <image>')
  if (missing.length > 0) console.error(`Set in apps/api/.env: ${missing.join(', ')}`)
  process.exit(1)
}
const env = settings.data
const image = new Uint8Array(await Bun.file(path).arrayBuffer())
const mimeType = detectImageType(image)
if (!mimeType) {
  console.error('Not a PNG, JPG or WebP image')
  process.exit(1)
}
const analyzer = createOpenRouterAnalyzer({ apiKey: env.OPENROUTER_API_KEY, model: env.AI_MODEL })
const started = Date.now()
console.log(await analyzer.analyze(image, mimeType))
console.log(`${analyzer.model}: ${String(Math.round((Date.now() - started) / 1000))} s`)
