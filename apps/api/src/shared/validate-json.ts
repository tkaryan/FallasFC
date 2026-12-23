import { validator } from 'hono/validator'
import type { z } from 'zod'
import { ApiException } from './api-exception'

/** Validates the JSON body and keeps its type available to the Hono RPC client. */
export const validateJson = <Schema extends z.ZodType>(schema: Schema) =>
  validator('json', (value): z.output<Schema> => {
    const result = schema.safeParse(value)
    if (!result.success) {
      throw new ApiException(400, 'VALIDATION_ERROR', 'Los datos enviados no son válidos.')
    }
    return result.data
  })
