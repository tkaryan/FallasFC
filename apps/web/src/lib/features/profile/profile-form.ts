import {
  updateProfileSchema,
  type Avatar,
  type PlayerPosition,
  type Profile,
} from '@fallas-fc/contracts'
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

const { fullName, nickname, phone, preferredPosition, jerseyNumber } = updateProfileSchema.shape
const { skinTone, hairStyle, hairColor } = updateProfileSchema.shape

const toNumber = (value: unknown) =>
  typeof value === 'string' ? (value.trim() === '' ? null : Number(value)) : value

export const profileFormSchema = z.object({
  fullName,
  nickname: z.preprocess(emptyAsNull, nickname),
  phone: z.preprocess(emptyAsNull, phone),
  preferredPosition: z.preprocess(emptyAsNull, preferredPosition),
  skinTone: z.preprocess(toNumber, skinTone),
  hairStyle: z.preprocess(toNumber, hairStyle),
  hairColor: z.preprocess(toNumber, hairColor),
  jerseyNumber: z.preprocess(toNumber, jerseyNumber),
})

export const toFormValues = (profile: Profile) => ({
  fullName: profile.fullName,
  nickname: profile.nickname ?? '',
  phone: profile.phone ?? '',
  preferredPosition: profile.preferredPosition ?? '',
  skinTone: String(profile.skinTone),
  hairStyle: String(profile.hairStyle),
  hairColor: String(profile.hairColor),
  jerseyNumber: profile.jerseyNumber === null ? '' : String(profile.jerseyNumber),
})

export type AvatarValues = Pick<
  ReturnType<typeof toFormValues>,
  'skinTone' | 'hairStyle' | 'hairColor' | 'jerseyNumber' | 'preferredPosition'
>

/** Preview of what is being chosen; a number that is not valid yet is left out. */
export const toAvatar = (values: AvatarValues): Avatar => ({
  skinTone: Number(values.skinTone),
  hairStyle: Number(values.hairStyle),
  hairColor: Number(values.hairColor),
  jerseyNumber: /^\d{1,2}$/.test(values.jerseyNumber) ? Number(values.jerseyNumber) : null,
  preferredPosition: values.preferredPosition === 'GOALKEEPER' ? 'GOALKEEPER' : null,
})
