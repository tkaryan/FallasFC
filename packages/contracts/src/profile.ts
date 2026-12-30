import { z } from 'zod'
import { avatarFields } from './avatar'
import { playerPositionSchema } from './enums'

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, 'Ingresa al menos 2 caracteres.')
  .max(80, 'Ingresa como máximo 80 caracteres.')

export const profileSchema = z.object({
  playerId: z.uuid(),
  email: z.string(),
  fullName: z.string(),
  nickname: z.string().nullable(),
  phone: z.string().nullable(),
  preferredPosition: playerPositionSchema.nullable(),
  ...avatarFields,
})
export type Profile = z.infer<typeof profileSchema>

/** Omitted fields stay unchanged; `null` clears an optional field. */
export const updateProfileSchema = z
  .object({
    fullName: fullNameSchema,
    nickname: z
      .string()
      .trim()
      .min(1, 'Ingresa un apodo.')
      .max(30, 'Ingresa como máximo 30 caracteres.')
      .nullable(),
    phone: z
      .string()
      .trim()
      .regex(/^9\d{8}$/, 'Ingresa un celular de 9 dígitos que empiece con 9.')
      .nullable(),
    preferredPosition: playerPositionSchema.nullable(),
    ...avatarFields,
  })
  .partial()
export type UpdateProfile = z.infer<typeof updateProfileSchema>
