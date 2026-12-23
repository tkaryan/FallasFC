import { apiErrorSchema } from '@fallas-fc/contracts'
import type { z } from 'zod'

const CONNECTION_MESSAGE = 'No se pudo conectar con el servidor. Inténtalo de nuevo.'

export class ApiRequestError extends Error {
  override name = 'ApiRequestError'

  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

interface JsonResponse {
  ok: boolean
  json(): Promise<unknown>
}

/** Validates a successful response, or throws the error reported by the API. */
export async function readResponse<Schema extends z.ZodType>(
  response: JsonResponse,
  schema: Schema,
): Promise<z.output<Schema>> {
  const body = await response.json()
  if (response.ok) return schema.parse(body)

  const { error } = apiErrorSchema.parse(body)
  throw new ApiRequestError(error.code, error.message)
}

/** For responses without a body. */
export async function expectSuccess(response: JsonResponse): Promise<void> {
  if (response.ok) return

  const { error } = apiErrorSchema.parse(await response.json())
  throw new ApiRequestError(error.code, error.message)
}

export const apiErrorMessage = (error: unknown): string =>
  error instanceof ApiRequestError ? error.message : CONNECTION_MESSAGE
