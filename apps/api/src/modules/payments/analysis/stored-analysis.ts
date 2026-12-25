import { receiptReadingSchema } from '@fallas-fc/contracts'
import { z } from 'zod'

/** What `payment_receipts.analysis` holds. */
export const storedAnalysisSchema = z.object({
  state: z.enum(['RUNNING', 'RETRY', 'DONE', 'FAILED']),
  model: z.string(),
  attempts: z.number(),
  startedAt: z.string(),
  nextAttemptAt: z.string().optional(),
  reading: receiptReadingSchema.optional(),
})
export type StoredAnalysis = z.infer<typeof storedAnalysisSchema>
