import { describe, expect, test } from 'bun:test'
import { z } from 'zod'
import { apiErrorMessage, readResponse } from './response'

const schema = z.object({ id: z.number() })
const failure = (promise: Promise<unknown>) => promise.catch((error: unknown) => error)

describe('readResponse', () => {
  test('returns the validated body', async () => {
    expect(await readResponse(Response.json({ id: 1, extra: true }), schema)).toEqual({ id: 1 })
  })

  test('shows the message sent by the API', async () => {
    const body = { error: { code: 'FORBIDDEN', message: 'No tienes permiso.' } }
    const error = await failure(readResponse(Response.json(body, { status: 403 }), schema))
    expect(apiErrorMessage(error)).toBe('No tienes permiso.')
  })

  test('hides the details of unexpected answers', async () => {
    const response = new Response('<html>Bad gateway</html>', { status: 502 })
    const error = await failure(readResponse(response, schema))
    expect(apiErrorMessage(error)).toBe('No se pudo conectar con el servidor. Inténtalo de nuevo.')
  })
})
