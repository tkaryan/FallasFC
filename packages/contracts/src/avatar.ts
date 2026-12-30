import { z } from 'zod'
import { playerPositionSchema } from './enums'

/** Each look is an index into the options that the web app draws. */
export const AVATAR_OPTIONS = 5
const option = z
  .number()
  .int()
  .min(0)
  .max(AVATAR_OPTIONS - 1)

export const avatarFields = {
  skinTone: option,
  hairStyle: option,
  hairColor: option,
  jerseyNumber: z
    .number('Ingresa un número.')
    .int('Ingresa un número entero.')
    .min(0, 'Como mínimo 0.')
    .max(99, 'Como máximo 99.')
    .nullable(),
}

/** Goalkeepers wear a different shirt. */
export const avatarSchema = z.object({
  ...avatarFields,
  preferredPosition: playerPositionSchema.nullable(),
})
export type Avatar = z.infer<typeof avatarSchema>
