import { z } from 'zod'
import { playerPositionSchema } from './enums'

/** What teammates can see of each other. */
export const publicPlayerSchema = z.object({
  id: z.uuid(),
  fullName: z.string(),
  nickname: z.string().nullable(),
  preferredPosition: playerPositionSchema.nullable(),
})
export type PublicPlayer = z.infer<typeof publicPlayerSchema>
