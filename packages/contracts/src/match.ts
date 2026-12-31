import { z } from 'zod'
import {
  matchStatusSchema,
  participantStatusSchema,
  paymentMethodSchema,
  walletProviderSchema,
} from './enums'
import { fullNameSchema } from './profile'
import { MAX_GUEST_LIMIT } from './team'

const text = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `Ingresa al menos ${min} caracteres.`)
    .max(max, `Ingresa como máximo ${max} caracteres.`)

/** Money travels as a decimal string so that no precision is lost. */
const amount = z
  .string()
  .trim()
  .regex(/^\d{1,6}(\.\d{1,2})?$/, 'Ingresa un monto, como 12.50.')

const instant = z.iso.datetime({ offset: true, error: 'Ingresa la fecha y la hora.' })

const wholeNumber = (min: number, max: number) =>
  z
    .number('Ingresa un número.')
    .int('Ingresa un número entero.')
    .min(min, `Como mínimo ${min}.`)
    .max(max, `Como máximo ${max}.`)

/** Court cost split among the seats, rounded up to S/ 0.10: smaller coins are not used. */
export function splitCost(cost: string, people: number): string | null {
  if (!amount.safeParse(cost).success || !Number.isInteger(people) || people < 1) return null
  const cents = Math.round(Number(cost) * 100)
  return (Math.ceil(cents / people / 10) / 10).toFixed(2)
}

export const createMatchSchema = z.object({
  name: text(2, 80),
  startsAt: instant,
  endsAt: instant,
  venueName: text(2, 120),
  venueUrl: z
    .url({ protocol: /^https$/, error: 'Pega un enlace que empiece con https://.' })
    .nullable()
    .optional(),
  reservationCost: amount,
  /** Defaults to the court cost split among the seats. */
  pricePerPerson: amount.optional(),
  maxParticipants: wholeNumber(2, 100),
  /** Defaults to the team setting. */
  guestLimit: wholeNumber(0, MAX_GUEST_LIMIT).optional(),
  waitlistEnabled: z.boolean().optional(),
  paymentAccountId: z.uuid().nullable().optional(),
})
export type CreateMatch = z.infer<typeof createMatchSchema>

export const updateMatchSchema = createMatchSchema.partial().extend({
  /** `FULL` is never set by hand: it follows the number of confirmed players. */
  status: matchStatusSchema.exclude(['DRAFT', 'FULL']).optional(),
})
export type UpdateMatch = z.infer<typeof updateMatchSchema>

export const matchSummarySchema = z.object({
  id: z.uuid(),
  teamId: z.uuid(),
  teamName: z.string(),
  name: z.string(),
  status: matchStatusSchema,
  startsAt: z.string(),
  endsAt: z.string(),
  venueName: z.string(),
  pricePerPerson: z.string(),
  currency: z.string(),
  maxParticipants: z.number(),
  confirmedCount: z.number(),
})
export type MatchSummary = z.infer<typeof matchSummarySchema>
export const matchSummaryListSchema = z.array(matchSummarySchema)

const recipientSchema = z
  .object({ provider: walletProviderSchema, holderName: z.string(), phone: z.string() })
  .nullable()

/** How to pay for a seat that needs a receipt right now. Empty when it does not. */
const receiptMethodsSchema = z.array(paymentMethodSchema)

export const matchSchema = matchSummarySchema.extend({
  venueUrl: z.string().nullable(),
  reservationCost: z.string(),
  guestLimit: z.number(),
  waitlistEnabled: z.boolean(),
  paymentAccountId: z.uuid().nullable(),
  recipient: recipientSchema,
  receiptMethods: receiptMethodsSchema,
  viewer: z.object({
    /** Already paid, for example before leaving the match. */
    hasPaid: z.boolean(),
    canManage: z.boolean(),
    isMember: z.boolean(),
    status: participantStatusSchema.nullable(),
    guestsUsed: z.number(),
  }),
})
export type Match = z.infer<typeof matchSchema>

export const participantSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  status: participantStatusSchema,
  invitedByName: z.string().nullable(),
  isSelf: z.boolean(),
  canRemove: z.boolean(),
  canMarkAttendance: z.boolean(),
  canLinkGuest: z.boolean(),
})
export type Participant = z.infer<typeof participantSchema>
export const participantListSchema = z.array(participantSchema)

export const attendanceSchema = z.object({ status: z.enum(['ATTENDED', 'ABSENT', 'CONFIRMED']) })
export type Attendance = z.infer<typeof attendanceSchema>['status']

export const addGuestSchema = z.object({ fullName: fullNameSchema })
export type AddGuest = z.infer<typeof addGuestSchema>

export const invitationSchema = z.object({ token: z.string(), expiresAt: z.string() })
export type Invitation = z.infer<typeof invitationSchema>

/** The token travels in the body so that it never appears in request logs. */
export const invitationTokenSchema = z.object({ token: z.string().regex(/^[\w-]{20,64}$/) })

export const invitationPreviewSchema = z.object({
  matchId: z.uuid(),
  linksGuest: z.boolean().optional(),
  matchName: z.string(),
  teamName: z.string(),
  inviterName: z.string(),
  startsAt: z.string(),
  venueName: z.string(),
  pricePerPerson: z.string(),
  currency: z.string(),
  recipient: recipientSchema,
  receiptMethods: receiptMethodsSchema,
})
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>
