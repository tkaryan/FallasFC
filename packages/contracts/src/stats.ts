import { z } from 'zod'
import { avatarSchema } from './avatar'

const count = z.number().int().min(0).max(30, 'Como máximo 30.')

export const recordStatsSchema = z.object({ goals: count, assists: count })
export type RecordStats = z.infer<typeof recordStatsSchema>

export const mvpVoteSchema = z.object({ participantId: z.uuid() })

export const votingStateSchema = z.enum(['NOT_OPEN', 'OPEN', 'CLOSED'])

export const matchStatsSchema = z.object({
  players: z.array(
    z.object({
      participantId: z.uuid(),
      name: z.string(),
      isSelf: z.boolean(),
      goals: z.number(),
      assists: z.number(),
      avatar: avatarSchema,
      /** Whether the viewer can record this player's goals and assists now. */
      canEdit: z.boolean(),
      canVoteFor: z.boolean(),
    }),
  ),
  voting: z.object({
    state: votingStateSchema,
    opensAt: z.string(),
    closesAt: z.string(),
    canVote: z.boolean(),
    /** Who the viewer voted for. */
    myVote: z.uuid().nullable(),
    votes: z.number(),
    /** Empty until the voting closes. A tie has several winners. */
    winners: z.array(z.uuid()),
  }),
})
export type MatchStats = z.infer<typeof matchStatsSchema>

const totals = { played: z.number(), goals: z.number(), assists: z.number(), mvps: z.number() }

export const rankingSchema = z.array(
  z.object({
    playerId: z.uuid(),
    name: z.string(),
    isSelf: z.boolean(),
    avatar: avatarSchema,
    ...totals,
  }),
)
export type Ranking = z.infer<typeof rankingSchema>

export const playerStatsSchema = z.object({
  ...totals,
  /** Latest first. */
  matches: z.array(
    z.object({
      matchId: z.uuid(),
      matchName: z.string(),
      teamName: z.string(),
      startsAt: z.string(),
      goals: z.number(),
      assists: z.number(),
      mvp: z.boolean(),
    }),
  ),
})
export type PlayerStats = z.infer<typeof playerStatsSchema>
