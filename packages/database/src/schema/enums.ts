import {
  matchStatusSchema,
  participantStatusSchema,
  paymentMethodSchema,
  paymentReviewReasonSchema,
  paymentStatusSchema,
  paymentValidationModeSchema,
  playerPositionSchema,
  playerSkillSchema,
  receiptSourceSchema,
  teamRoleSchema,
  verificationMethodSchema,
  walletProviderSchema,
} from '@fallas-fc/contracts'
import { pgEnum } from 'drizzle-orm/pg-core'

export const teamRole = pgEnum('team_role', teamRoleSchema.enum)
export const playerPosition = pgEnum('player_position', playerPositionSchema.enum)
export const playerSkill = pgEnum('player_skill', playerSkillSchema.enum)
export const matchStatus = pgEnum('match_status', matchStatusSchema.enum)
export const participantStatus = pgEnum('participant_status', participantStatusSchema.enum)
export const paymentStatus = pgEnum('payment_status', paymentStatusSchema.enum)
export const paymentMethod = pgEnum('payment_method', paymentMethodSchema.enum)
export const walletProvider = pgEnum('wallet_provider', walletProviderSchema.enum)
export const verificationMethod = pgEnum('verification_method', verificationMethodSchema.enum)
export const paymentValidationMode = pgEnum(
  'payment_validation_mode',
  paymentValidationModeSchema.enum,
)
export const paymentReviewReason = pgEnum('payment_review_reason', paymentReviewReasonSchema.enum)
export const receiptSource = pgEnum('receipt_source', receiptSourceSchema.enum)

export const deliveryChannel = pgEnum('delivery_channel', ['WEB_PUSH'])
export const deliveryStatus = pgEnum('delivery_status', ['PENDING', 'SENT', 'FAILED'])
