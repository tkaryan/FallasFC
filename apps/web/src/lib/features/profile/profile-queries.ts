import { api } from '#lib/api/client.js'
import { readResponse } from '#lib/api/response.js'
import { profileSchema, type UpdateProfile } from '@fallas-fc/contracts'
import { createQuery } from '@tanstack/svelte-query'

export const profileKey = ['profile'] as const

export const createProfileQuery = () =>
  createQuery(() => ({
    queryKey: profileKey,
    queryFn: async () => readResponse(await api.me.$get(), profileSchema),
  }))

export const updateProfile = async (changes: UpdateProfile) =>
  readResponse(await api.me.$patch({ json: changes }), profileSchema)
