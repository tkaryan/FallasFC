import { api, fetchFile } from '#lib/api/client.js'
import { expectSuccess, readResponse } from '#lib/api/response.js'
import {
  invitationPreviewSchema,
  invitationSchema,
  lineupSchema,
  matchSchema,
  matchSummaryListSchema,
  participantListSchema,
  type Attendance,
  type CreateMatch,
  type Lineup,
  type SignUp,
  type UpdateMatch,
} from '@fallas-fc/contracts'
import { createQuery } from '@tanstack/svelte-query'

export const matchKeys = {
  all: ['matches'] as const,
  mine: ['matches', 'mine'] as const,
  team: (teamId: string) => ['matches', 'team', teamId] as const,
  one: (matchId: string) => ['matches', matchId] as const,
  participants: (matchId: string) => ['matches', matchId, 'participants'] as const,
  lineup: (matchId: string) => ['matches', matchId, 'lineup'] as const,
}

const one = api.matches[':matchId']

export const createMyMatchesQuery = () =>
  createQuery(() => ({
    queryKey: matchKeys.mine,
    queryFn: async () => readResponse(await api.me.matches.$get(), matchSummaryListSchema),
  }))

export const createTeamMatchesQuery = (teamId: () => string) =>
  createQuery(() => ({
    queryKey: matchKeys.team(teamId()),
    queryFn: async () =>
      readResponse(
        await api.teams[':teamId'].matches.$get({ param: { teamId: teamId() } }),
        matchSummaryListSchema,
      ),
  }))

export const createMatchQuery = (matchId: () => string) =>
  createQuery(() => ({
    queryKey: matchKeys.one(matchId()),
    queryFn: async () =>
      readResponse(await one.$get({ param: { matchId: matchId() } }), matchSchema),
  }))

export const createParticipantsQuery = (matchId: () => string) =>
  createQuery(() => ({
    queryKey: matchKeys.participants(matchId()),
    queryFn: async () =>
      readResponse(
        await one.participants.$get({ param: { matchId: matchId() } }),
        participantListSchema,
      ),
  }))

export const createLineupQuery = (matchId: () => string) =>
  createQuery(() => ({
    queryKey: matchKeys.lineup(matchId()),
    queryFn: async () =>
      readResponse(await one.lineup.$get({ param: { matchId: matchId() } }), lineupSchema),
  }))

export const saveLineup = async (matchId: string, { pitchSize, players }: Lineup) =>
  expectSuccess(
    await one.lineup.$put({
      param: { matchId },
      json: {
        pitchSize,
        spots: players.flatMap(({ participantId, spot }) =>
          spot ? [{ participantId, ...spot }] : [],
        ),
      },
    }),
  )

export type SignUpTarget = { matchId: string } | { token: string }

/** The token travels in the body, like everywhere else. */
export const signUp = async (target: SignUpTarget, values: SignUp, receipt: File) => {
  const isInvitation = 'token' in target
  const body = new FormData()
  body.set('data', JSON.stringify(isInvitation ? { ...values, ...target } : values))
  body.set('file', receipt)
  const path = isInvitation ? '/invitations/sign-up' : `/matches/${target.matchId}/sign-up`
  return readResponse(await fetchFile(path, { method: 'POST', body }), matchSchema)
}

export const createMatch = async (teamId: string, values: CreateMatch) =>
  readResponse(
    await api.teams[':teamId'].matches.$post({ param: { teamId }, json: values }),
    matchSchema,
  )

export const updateMatch = async (matchId: string, changes: UpdateMatch) =>
  readResponse(await one.$patch({ param: { matchId }, json: changes }), matchSchema)

export const joinMatch = async (matchId: string) =>
  readResponse(await one.join.$post({ param: { matchId } }), matchSchema)

export const leaveMatch = async (matchId: string) =>
  readResponse(await one.leave.$post({ param: { matchId } }), matchSchema)

export const addGuest = async (matchId: string, fullName: string) =>
  readResponse(await one.guests.$post({ param: { matchId }, json: { fullName } }), matchSchema)

export const removeParticipant = async (matchId: string, participantId: string) =>
  expectSuccess(
    await one.participants[':participantId'].$delete({ param: { matchId, participantId } }),
  )

export const markAttendance = async (matchId: string, participantId: string, status: Attendance) =>
  expectSuccess(
    await one.participants[':participantId'].attendance.$patch({
      param: { matchId, participantId },
      json: { status },
    }),
  )
export const createGuestLink = async (matchId: string, participantId: string) =>
  readResponse(
    await one.participants[':participantId'].invite.$post({ param: { matchId, participantId } }),
    invitationSchema,
  )

export const createInvitation = async (matchId: string) =>
  readResponse(await one.invitations.$post({ param: { matchId } }), invitationSchema)

export const previewInvitation = async (token: string) =>
  readResponse(await api.invitations.preview.$post({ json: { token } }), invitationPreviewSchema)

export const acceptInvitation = async (token: string) =>
  readResponse(await api.invitations.accept.$post({ json: { token } }), matchSchema)
