/** Limits for receipt images, shared so the web can reject a file before sending it. */
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024
export const RECEIPT_MAX_PER_PAYMENT = 5
export const RECEIPT_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
export type ReceiptMimeType = (typeof RECEIPT_MIME_TYPES)[number]
