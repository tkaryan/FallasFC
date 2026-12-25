import type { PaymentReviewReason, ReceiptReading } from '@fallas-fc/contracts'
import { toCents } from '../services/money'

export interface ExpectedPayment {
  amount: string
  /** Holder of the account that was paid; null when the payment has none. */
  recipientName: string | null
  /** Number of that account. */
  recipientPhone: string | null
  declaredAt: Date
}

const words = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)

/** Wallets shorten names ("Sebastian B."): every word read must start a word of the holder. */
function sameRecipient(read: string, holder: string) {
  const expected = words(holder)
  const found = words(read)
  return (
    found.some((word) => word.length > 2) &&
    found.every((word) => expected.some((part) => part.startsWith(word)))
  )
}

/** `America/Lima` has no daylight saving time. */
const limaDate = (instant: Date) =>
  new Date(instant.getTime() - 5 * 60 * 60_000).toISOString().slice(0, 10)

const DAY_MS = 24 * 60 * 60_000

/** The first rule that fails, or null when nothing looks wrong. */
export function reviewReasonFor(
  reading: ReceiptReading,
  expected: ExpectedPayment,
  now: Date,
): PaymentReviewReason | null {
  if (!reading.isReceipt) return 'UNREADABLE_RECEIPT'
  const { amount, recipientName, operationNumber, transactionDate } = reading
  if (amount === null || !recipientName || !operationNumber || !transactionDate) {
    return 'MISSING_INFORMATION'
  }
  if (reading.transactionStatus !== 'SUCCESS') return 'MISSING_INFORMATION'
  if (reading.currency && reading.currency !== 'PEN') return 'AMOUNT_MISMATCH'
  if (Math.round(amount * 100) !== toCents(expected.amount)) return 'AMOUNT_MISMATCH'
  if (!expected.recipientName || !sameRecipient(recipientName, expected.recipientName)) {
    return 'INVALID_RECIPIENT'
  }
  // A second signal: names are short and repeat. Receipts without the number skip it.
  const digits = reading.recipientPhoneDigits
  if (digits && !expected.recipientPhone?.endsWith(digits)) return 'INVALID_RECIPIENT'
  // Paying a few days before declaring is normal; a date in the future is not.
  const earliest = limaDate(new Date(expected.declaredAt.getTime() - 7 * DAY_MS))
  if (transactionDate < earliest || transactionDate > limaDate(now)) return 'INVALID_DATE'
  return null
}
