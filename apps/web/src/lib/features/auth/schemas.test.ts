import { describe, expect, test } from 'bun:test'
import { resetPasswordSchema, signInSchema, signUpSchema } from './schemas'

describe('auth schemas', () => {
  test('normalizes the email but never the password', () => {
    expect(signInSchema.parse({ email: ' Ana@Example.COM ', password: ' a b ' })).toEqual({
      email: 'ana@example.com',
      password: ' a b ',
    })
  })

  test.each(['1234567', 'ñ'.repeat(37)])('rejects the new password %p', (password) => {
    const account = { fullName: 'Ana Pérez', email: 'ana@example.com', password }
    expect(signUpSchema.safeParse(account).success).toBe(false)
  })

  test('requires both passwords to match', () => {
    const result = resetPasswordSchema.safeParse({ password: '12345678', confirmation: '1234' })
    expect(result.error?.issues[0]?.path).toEqual(['confirmation'])
  })
})
