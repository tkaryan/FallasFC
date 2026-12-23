import { z } from 'zod'
import {
  paymentMethodSchema,
  paymentValidationModeSchema,
  playerPositionSchema,
  teamRoleSchema,
  walletProviderSchema,
} from './enums'
import { fullNameSchema } from './profile'

const teamName = z
  .string()
  .trim()
  .min(2, 'Ingresa al menos 2 caracteres.')
  .max(60, 'Ingresa como máximo 60 caracteres.')
const description = z.string().trim().min(1).max(500, 'Ingresa como máximo 500 caracteres.')
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Usa un color como #14532d.')
const whatsappUrl = z.url({
  protocol: /^https$/,
  hostname: /^(chat\.whatsapp\.com|wa\.me)$/,
  error: 'Pega el enlace de invitación de WhatsApp.',
})

export const createTeamSchema = z.object({
  name: teamName,
  description: description.nullable().optional(),
  primaryColor: color.nullable().optional(),
  secondaryColor: color.nullable().optional(),
  whatsappUrl: whatsappUrl.nullable().optional(),
})
export type CreateTeam = z.infer<typeof createTeamSchema>

/** Omitted fields stay unchanged; `null` clears an optional field. */
export const updateTeamSchema = createTeamSchema.partial()
export type UpdateTeam = z.infer<typeof updateTeamSchema>

export const teamSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  primaryColor: z.string().nullable(),
  secondaryColor: z.string().nullable(),
  whatsappUrl: z.string().nullable(),
  /** Role of the authenticated user in this team. */
  role: teamRoleSchema,
})
export type Team = z.infer<typeof teamSchema>
export const teamListSchema = z.array(teamSchema)

export const MAX_GUEST_LIMIT = 10

export const teamSettingsSchema = z.object({
  defaultGuestLimit: z
    .number('Ingresa un número.')
    .int('Ingresa un número entero.')
    .min(0, 'No puede ser negativo.')
    .max(MAX_GUEST_LIMIT, `Como máximo ${MAX_GUEST_LIMIT}.`),
  paymentMethods: z
    .array(paymentMethodSchema)
    .min(1, 'Elige al menos un método de pago.')
    .transform((methods) => [...new Set(methods)]),
  paymentValidationMode: paymentValidationModeSchema,
})
export type TeamSettings = z.infer<typeof teamSettingsSchema>
export const updateTeamSettingsSchema = teamSettingsSchema.partial()
export type UpdateTeamSettings = z.infer<typeof updateTeamSettingsSchema>

export const teamMemberSchema = z.object({
  id: z.uuid(),
  playerId: z.uuid(),
  fullName: z.string(),
  nickname: z.string().nullable(),
  preferredPosition: playerPositionSchema.nullable(),
  role: teamRoleSchema,
  /** Only sent to administrators. */
  email: z.string().nullable(),
})
export type TeamMember = z.infer<typeof teamMemberSchema>
export const teamMemberListSchema = z.array(teamMemberSchema)

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Ingresa un correo válido.')),
})
export type AddMember = z.infer<typeof addMemberSchema>

/** Ownership cannot be granted by changing a role. */
export const updateMemberRoleSchema = z.object({ role: teamRoleSchema.exclude(['OWNER']) })
export type UpdateMemberRole = z.infer<typeof updateMemberRoleSchema>

export const createPaymentAccountSchema = z.object({
  provider: walletProviderSchema,
  holderName: fullNameSchema,
  phone: z
    .string()
    .trim()
    .regex(/^9\d{8}$/, 'Ingresa un celular de 9 dígitos que empiece con 9.'),
})
export type CreatePaymentAccount = z.infer<typeof createPaymentAccountSchema>

export const paymentAccountSchema = z.object({
  id: z.uuid(),
  playerId: z.uuid(),
  provider: walletProviderSchema,
  holderName: z.string(),
  phone: z.string(),
})
export type PaymentAccount = z.infer<typeof paymentAccountSchema>
export const paymentAccountListSchema = z.array(paymentAccountSchema)
