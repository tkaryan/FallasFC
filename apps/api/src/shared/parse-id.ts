import { z } from 'zod'
import { ApiException } from './api-exception'

/** A malformed id is answered like a missing resource, without querying the database. */
export function parseId(value: string | undefined) {
  const id = z.uuid().safeParse(value)
  if (!id.success) throw new ApiException(404, 'NOT_FOUND', 'El recurso solicitado no existe.')
  return id.data
}
