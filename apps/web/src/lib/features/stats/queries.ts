import { api } from '#lib/api/client.js'
import { expectSuccess, readResponse } from '#lib/api/response.js'
import {
  matchStatsSchema,
  playerCardSchema,
  playerStatsSchema,
  rankingSchema,
  type RateSkill,
  type RecordStats,
} from '@fallas-fc/contracts'
import { createQuery } from '@tanstack/svelte-query'

export const statsKeys = {
  all: ['stats'] as const,
  match: (matchId: string) => ['stats', 'match', matchId] as const,
  team: (teamId: string) => ['stats', 'team', teamId] as const,
  mine: ['stats', 'mine'] as const,
  card: (playerId: string) => ['stats', 'card', playerId] as const,
}

const one = api.matches[':matchId']

export const createMatchStatsQuery = (matchId: () => string) =>
  createQuery(() => ({
    queryKey: statsKeys.match(matchId()),
    queryFn: async () =>
      readResponse(await one.stats.$get({ param: { matchId: matchId() } }), matchStatsSchema),
  }))

export const createRankingQuery = (teamId: () => string) =>
  createQuery(() => ({
    queryKey: statsKeys.team(teamId()),
    queryFn: async () =>
      readResponse(
        await api.teams[':teamId'].ranking.$get({ param: { teamId: teamId() } }),
        rankingSchema,
      ),
  }))

export const createMyStatsQuery = () =>
  createQuery(() => ({
    queryKey: statsKeys.mine,
    queryFn: async () => readResponse(await api.me.stats.$get(), playerStatsSchema),
  }))

export const createCardQuery = (playerId: () => string) =>
  createQuery(() => ({
    queryKey: statsKeys.card(playerId()),
    queryFn: async () =>
      readResponse(
        await api.players[':playerId'].card.$get({ param: { playerId: playerId() } }),
        playerCardSchema,
      ),
  }))

export const rateSkill = async (playerId: string, rating: RateSkill) =>
  expectSuccess(await api.players[':playerId'].skills.$put({ param: { playerId }, json: rating }))

export const recordStats = async (matchId: string, participantId: string, values: RecordStats) =>
  expectSuccess(
    await one.stats[':participantId'].$put({ param: { matchId, participantId }, json: values }),
  )

export const voteMvp = async (matchId: string, participantId: string) =>
  expectSuccess(await one['mvp-vote'].$put({ param: { matchId }, json: { participantId } }))
