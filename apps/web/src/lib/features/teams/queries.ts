import { api } from '#lib/api/client.js'
import { expectSuccess, readResponse } from '#lib/api/response.js'
import {
  invitationSchema,
  paymentAccountListSchema,
  paymentAccountSchema,
  teamListSchema,
  teamMemberListSchema,
  teamMemberSchema,
  teamSchema,
  teamSettingsSchema,
  type CreatePaymentAccount,
  type CreateTeam,
  type UpdateTeamSettings,
} from '@fallas-fc/contracts'
import { createQuery } from '@tanstack/svelte-query'

export const teamKeys = {
  all: ['teams'] as const,
  one: (teamId: string) => ['teams', teamId] as const,
  members: (teamId: string) => ['teams', teamId, 'members'] as const,
  settings: (teamId: string) => ['teams', teamId, 'settings'] as const,
  accounts: (teamId: string) => ['teams', teamId, 'accounts'] as const,
}

const one = api.teams[':teamId']

export const transferOwnership = async (teamId: string, memberId: string) =>
  expectSuccess(await one.members[':memberId'].ownership.$post({ param: { teamId, memberId } }))
export const deleteTeam = async (teamId: string) =>
  expectSuccess(await one.$delete({ param: { teamId } }))
export const inviteToTeam = async (teamId: string) =>
  readResponse(
    await one.invitations.$post({ param: { teamId } }),
    invitationSchema.pick({ token: true }),
  )
export const acceptTeamInvitation = async (token: string) =>
  readResponse(
    await api.teams['accept-invitation'].$post({ json: { token } }),
    teamSchema.pick({ id: true }),
  )

export const createTeamsQuery = () =>
  createQuery(() => ({
    queryKey: teamKeys.all,
    queryFn: async () => readResponse(await api.teams.$get(), teamListSchema),
  }))

export const createTeamQuery = (teamId: () => string) =>
  createQuery(() => ({
    queryKey: teamKeys.one(teamId()),
    queryFn: async () => readResponse(await one.$get({ param: { teamId: teamId() } }), teamSchema),
  }))

export const createMembersQuery = (teamId: () => string) =>
  createQuery(() => ({
    queryKey: teamKeys.members(teamId()),
    queryFn: async () =>
      readResponse(await one.members.$get({ param: { teamId: teamId() } }), teamMemberListSchema),
  }))

export const createSettingsQuery = (teamId: () => string) =>
  createQuery(() => ({
    queryKey: teamKeys.settings(teamId()),
    queryFn: async () =>
      readResponse(await one.settings.$get({ param: { teamId: teamId() } }), teamSettingsSchema),
  }))

export const createAccountsQuery = (teamId: () => string) =>
  createQuery(() => ({
    queryKey: teamKeys.accounts(teamId()),
    queryFn: async () =>
      readResponse(
        await one['payment-accounts'].$get({ param: { teamId: teamId() } }),
        paymentAccountListSchema,
      ),
  }))

export const createTeam = async (values: CreateTeam) =>
  readResponse(await api.teams.$post({ json: values }), teamSchema)

export const updateTeam = async (teamId: string, changes: CreateTeam) =>
  readResponse(await one.$patch({ param: { teamId }, json: changes }), teamSchema)

export const updateSettings = async (teamId: string, changes: UpdateTeamSettings) =>
  readResponse(await one.settings.$patch({ param: { teamId }, json: changes }), teamSettingsSchema)

export const addMember = async (teamId: string, email: string) =>
  readResponse(await one.members.$post({ param: { teamId }, json: { email } }), teamMemberSchema)

export const setMemberRole = async (teamId: string, memberId: string, role: 'ADMIN' | 'MEMBER') =>
  readResponse(
    await one.members[':memberId'].$patch({ param: { teamId, memberId }, json: { role } }),
    teamMemberSchema,
  )

export const removeMember = async (teamId: string, memberId: string) =>
  expectSuccess(await one.members[':memberId'].$delete({ param: { teamId, memberId } }))

export const addAccount = async (teamId: string, account: CreatePaymentAccount) =>
  readResponse(
    await one['payment-accounts'].$post({ param: { teamId }, json: account }),
    paymentAccountSchema,
  )

export const removeAccount = async (teamId: string, accountId: string) =>
  expectSuccess(
    await one['payment-accounts'][':accountId'].$delete({ param: { teamId, accountId } }),
  )
