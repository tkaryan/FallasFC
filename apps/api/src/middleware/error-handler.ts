import type { ApiError } from '@fallas-fc/contracts'
import type { ErrorHandler, NotFoundHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { ApiException } from '../shared/api-exception'

const errorBody = (code: string, message: string): ApiError => ({ error: { code, message } })

export const handleError: ErrorHandler = (error, c) => {
  if (error instanceof ApiException) {
    return c.json(errorBody(error.code, error.message), error.status)
  }
  if (error instanceof HTTPException && error.status < 500) {
    return c.json(errorBody('BAD_REQUEST', 'La solicitud no es válida.'), error.status)
  }

  // Database errors include the row in `detail`, so log only what identifies the failure.
  console.error(describeError(error))
  return c.json(errorBody('INTERNAL_ERROR', 'Ocurrió un error inesperado.'), 500)
}

export const handleNotFound: NotFoundHandler = (c) =>
  c.json(errorBody('NOT_FOUND', 'El recurso solicitado no existe.'), 404)

/** Drizzle puts query parameters in the message of its errors; its cause does not. */
export function describeError(error: Error): string {
  const source = error.cause instanceof Error ? error.cause : error
  const frames = error.stack?.split('\n').filter((line) => line.trimStart().startsWith('at ')) ?? []
  return [`${source.name}: ${source.message}`, ...frames].join('\n')
}
