import { z } from 'zod'

/** Domain enumerations. The database schema builds its PostgreSQL enums from these. */

export const teamRoleSchema = z.enum(['OWNER', 'ADMIN', 'MEMBER'])
export type TeamRole = z.infer<typeof teamRoleSchema>

export const playerPositionSchema = z.enum(['GOALKEEPER', 'DEFENDER', 'MIDFIELDER', 'FORWARD'])
export type PlayerPosition = z.infer<typeof playerPositionSchema>

export const matchStatusSchema = z.enum([
  'DRAFT',
  'OPEN',
  'FULL',
  'CLOSED',
  'FINISHED',
  'CANCELLED',
])
export type MatchStatus = z.infer<typeof matchStatusSchema>

export const participantStatusSchema = z.enum([
  'CONFIRMED',
  'WAITLISTED',
  'CANCELLED',
  'ATTENDED',
  'ABSENT',
])
export type ParticipantStatus = z.infer<typeof participantStatusSchema>

export const paymentStatusSchema = z.enum(['PENDING', 'REVIEW', 'CONFIRMED'])
export type PaymentStatus = z.infer<typeof paymentStatusSchema>

export const paymentMethodSchema = z.enum(['YAPE', 'PLIN', 'CASH', 'TRANSFER'])
export type PaymentMethod = z.infer<typeof paymentMethodSchema>

export const walletProviderSchema = z.enum(['YAPE', 'PLIN'])
export type WalletProvider = z.infer<typeof walletProviderSchema>

export const verificationMethodSchema = z.enum(['MANUAL', 'AUTOMATIC'])
export type VerificationMethod = z.infer<typeof verificationMethodSchema>

export const paymentValidationModeSchema = z.enum(['MANUAL', 'AI_ASSISTED'])
export type PaymentValidationMode = z.infer<typeof paymentValidationModeSchema>

export const paymentReviewReasonSchema = z.enum([
  'AMOUNT_MISMATCH',
  'UNREADABLE_RECEIPT',
  'INVALID_RECIPIENT',
  'DUPLICATED_RECEIPT',
  'INVALID_DATE',
  'ANALYSIS_FAILED',
  'MISSING_INFORMATION',
])
export type PaymentReviewReason = z.infer<typeof paymentReviewReasonSchema>

export const receiptSourceSchema = z.enum([
  'SCREENSHOT',
  'NOTIFICATION',
  'MANUAL',
  'PAYMENT_GATEWAY',
])
export type ReceiptSource = z.infer<typeof receiptSourceSchema>
