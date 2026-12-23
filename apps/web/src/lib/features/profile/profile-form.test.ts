import { expect, test } from 'bun:test'
import { profileFormSchema, toFormValues } from './profile-form'

const profile = {
  playerId: '22222222-2222-4222-8222-222222222222',
  email: 'ana@example.com',
  fullName: 'Ana Pérez',
  nickname: null,
  phone: '987654321',
  preferredPosition: null,
}

test('an untouched form keeps the profile as it was', () => {
  expect(profileFormSchema.parse(toFormValues(profile))).toEqual({
    fullName: 'Ana Pérez',
    nickname: null,
    phone: '987654321',
    preferredPosition: null,
  })
})

test('the name cannot be cleared', () => {
  const values = { ...toFormValues(profile), fullName: '  ' }
  expect(profileFormSchema.safeParse(values).success).toBe(false)
})
