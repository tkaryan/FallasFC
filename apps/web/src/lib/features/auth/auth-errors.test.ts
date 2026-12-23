import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { expect, test } from 'bun:test'
import { authErrorMessage } from './auth-errors'

test.each<[unknown, string]>([
  [new AuthApiError('x', 400, 'invalid_credentials'), 'El correo o la contraseña'],
  [new AuthRetryableFetchError('x', 0), 'No se pudo conectar'],
  [new AuthApiError('internal detail', 500, 'unexpected_failure'), 'No pudimos completar'],
  ['anything else', 'No pudimos completar'],
])('explains %p in Spanish', (error, message) => {
  expect(authErrorMessage(error)).toStartWith(message)
})
