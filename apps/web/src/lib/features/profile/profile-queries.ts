import { api } from '#lib/api/client.js'
import { readResponse } from '#lib/api/response.js'
import { profileSchema, type UpdateProfile } from '@fallas-fc/contracts'
import { createQuery, type QueryClient } from '@tanstack/svelte-query'

export const profileKey = ['profile'] as const

export const createProfileQuery = () =>
  createQuery(() => ({
    queryKey: profileKey,
    queryFn: async () => readResponse(await api.me.$get(), profileSchema),
  }))

export async function saveProfile(queryClient: QueryClient, changes: UpdateProfile) {
  const saved = readResponse(await api.me.$patch({ json: changes }), profileSchema)
  queryClient.setQueryData(profileKey, await saved)
  // The cards and rankings draw the avatar too.
  await queryClient.invalidateQueries({ queryKey: ['stats'] })
}
