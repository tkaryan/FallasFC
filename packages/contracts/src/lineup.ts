import { z } from 'zod'
import { avatarSchema } from './avatar'

/** Players per side. */
export const MIN_PITCH_SIZE = 5
export const MAX_PITCH_SIZE = 11
const pitchSizeSchema = z.number().int().min(MIN_PITCH_SIZE).max(MAX_PITCH_SIZE)

const percentage = z.number().int().min(0).max(100)

/** Place on a pitch seen from above, in percentages from its top left corner. */
export const spotSchema = z.object({ x: percentage, y: percentage })
export type Spot = z.infer<typeof spotSchema>

/** The home side plays in the lower half. */
export const isHomeSpot = (spot: Spot) => spot.y >= 50

/** Until someone chooses, the pitch that fits the seats of the match. */
export const defaultPitchSize = (seats: number) =>
  Math.min(MAX_PITCH_SIZE, Math.max(MIN_PITCH_SIZE, Math.ceil(seats / 2)))

export const saveLineupSchema = z
  .object({
    pitchSize: pitchSizeSchema,
    /** Whoever is missing here stays on the bench. */
    spots: z.array(spotSchema.extend({ participantId: z.uuid() })).max(MAX_PITCH_SIZE * 2),
  })
  .refine(({ spots }) => new Set(spots.map((s) => s.participantId)).size === spots.length)
  .refine(({ pitchSize, spots }) => {
    const home = spots.filter(isHomeSpot).length
    return home <= pitchSize && spots.length - home <= pitchSize
  })
export type SaveLineup = z.infer<typeof saveLineupSchema>

export const lineupSchema = z.object({
  canEdit: z.boolean(),
  pitchSize: pitchSizeSchema,
  players: z.array(
    z.object({
      participantId: z.uuid(),
      name: z.string(),
      avatar: avatarSchema,
      spot: spotSchema.nullable(),
    }),
  ),
})
export type Lineup = z.infer<typeof lineupSchema>
export type LineupPlayer = Lineup['players'][number]
