import { z } from 'zod'
import { avatarSchema } from './avatar'

export const playerSkillSchema = z.enum([
  'SPEED',
  'FINISHING',
  'PASSING',
  'DRIBBLING',
  'DEFENDING',
  'GRIT',
])
export type PlayerSkill = z.infer<typeof playerSkillSchema>

export const rateSkillSchema = z.object({
  skill: playerSkillSchema,
  score: z.number().int().min(1).max(5),
})
export type RateSkill = z.infer<typeof rateSkillSchema>

export const playerCardSchema = z.object({
  playerId: z.uuid(),
  name: z.string(),
  avatar: avatarSchema,
  isSelf: z.boolean(),
  /** Matches of the teams that the viewer shares with the player. */
  played: z.number(),
  goals: z.number(),
  assists: z.number(),
  mvps: z.number(),
  /** Average of the rated skills. */
  overall: z.number().nullable(),
  skills: z.array(
    z.object({
      skill: playerSkillSchema,
      /** What the player says about themselves. */
      own: z.number().nullable(),
      /** What teammates say. It replaces `own` as soon as there is one. */
      average: z.number().nullable(),
      raters: z.number(),
      /** Teammates whose score matches `own`. */
      agreeing: z.number(),
      /** The viewer's score. */
      mine: z.number().nullable(),
    }),
  ),
})
export type PlayerCard = z.infer<typeof playerCardSchema>
