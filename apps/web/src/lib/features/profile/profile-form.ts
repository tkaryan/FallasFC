import { updateProfileSchema, type PlayerPosition, type Profile } from '@fallas-fc/contracts'
import { z } from 'zod'

export const POSITION_LABELS: Record<PlayerPosition, string> = {
  GOALKEEPER: 'Arquero',
  DEFENDER: 'Defensa',
  MIDFIELDER: 'Mediocampista',
  FORWARD: 'Delantero',
}

/** An empty text field clears the value. */
const emptyAsNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value

const { fullName, nickname, phone, preferredPosition } = updateProfileSchema.shape

export const profileFormSchema = z.object({
  fullName,
  nickname: z.preprocess(emptyAsNull, nickname),
  phone: z.preprocess(emptyAsNull, phone),
  preferredPosition: z.preprocess(emptyAsNull, preferredPosition),
})

export const toFormValues = (profile: Profile) => ({
  fullName: profile.fullName,
  nickname: profile.nickname ?? '',
  phone: profile.phone ?? '',
  preferredPosition: profile.preferredPosition ?? '',
})
