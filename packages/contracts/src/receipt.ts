import { z } from 'zod'

/** Limits for receipt images, shared so the web can reject a file before sending it. */
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024
export const RECEIPT_MAX_PER_PAYMENT = 5
export const RECEIPT_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
export type ReceiptMimeType = (typeof RECEIPT_MIME_TYPES)[number]

const text = z.string().trim().max(120).nullable()

/** What the model reads from a receipt. It is untrusted: the backend rules decide. */
export const receiptReadingSchema = z.object({
  isReceipt: z.boolean(),
  provider: z.enum(['YAPE', 'PLIN', 'OTHER']).nullable(),
  amount: z.number().nonnegative().nullable(),
  currency: text,
  recipientName: text,
  /** Last three digits of the number that received the money, if the receipt shows them. */
  recipientPhoneDigits: z
    .string()
    .nullable()
    .default(null)
    .transform((value) => /\d{3}(?=\D*$)/.exec(value ?? '')?.[0] ?? null),
  operationNumber: z
    .union([z.string(), z.number()])
    .transform((value) => String(value).replace(/\s/g, '').slice(0, 40))
    .nullable(),
  transactionDate: z.iso.date().nullable(),
  transactionStatus: z.enum(['SUCCESS', 'FAILED', 'UNKNOWN']),
})
export type ReceiptReading = z.infer<typeof receiptReadingSchema>
