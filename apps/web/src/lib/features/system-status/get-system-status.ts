import { publicApi } from '#lib/api/client.js'
import { healthResponseSchema, type HealthResponse } from '@fallas-fc/contracts'

/** A 503 is a valid answer here: the API is up but reports a degraded state. */
export async function getSystemStatus(): Promise<HealthResponse> {
  const response = await publicApi.health.$get()
  return healthResponseSchema.parse(await response.json())
}
