import { isAuthRetryableFetchError } from '@supabase/supabase-js'

const MESSAGES: Partial<Record<string, string>> = {
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  email_not_confirmed: 'Confirma tu correo con el enlace que te enviamos.',
  email_exists: 'Ya existe una cuenta con este correo.',
  user_already_exists: 'Ya existe una cuenta con este correo.',
  email_address_invalid: 'Ingresa un correo válido.',
  weak_password: 'Elige una contraseña más segura.',
  same_password: 'La nueva contraseña debe ser distinta de la anterior.',
  signup_disabled: 'El registro está deshabilitado por el momento.',
  over_email_send_rate_limit: 'Enviamos demasiados correos. Espera unos minutos.',
  over_request_rate_limit: 'Hiciste demasiados intentos. Espera unos minutos.',
}

export function authErrorMessage(error: unknown): string {
  if (isAuthRetryableFetchError(error)) {
    return 'No se pudo conectar con el servicio de cuentas. Inténtalo de nuevo.'
  }
  const code = error instanceof Error && 'code' in error ? String(error.code) : ''
  return MESSAGES[code] ?? 'No pudimos completar la operación. Inténtalo de nuevo.'
}
