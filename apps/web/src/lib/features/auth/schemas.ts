import { fullNameSchema } from '@fallas-fc/contracts'
import { z } from 'zod'

export const MIN_PASSWORD_LENGTH = 8

const email = z.string().trim().toLowerCase().pipe(z.email('Ingresa un correo válido.'))
const newPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Usa al menos ${MIN_PASSWORD_LENGTH} caracteres.`)
  // Supabase hashes with bcrypt, which ignores everything after 72 bytes.
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'La contraseña es muy larga.')

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Ingresa tu contraseña.'),
})
export const signUpSchema = z.object({ fullName: fullNameSchema, email, password: newPassword })
export const forgotPasswordSchema = z.object({ email })
export const resetPasswordSchema = z
  .object({ password: newPassword, confirmation: z.string() })
  .refine((value) => value.password === value.confirmation, {
    path: ['confirmation'],
    error: 'Las contraseñas no coinciden.',
  })
