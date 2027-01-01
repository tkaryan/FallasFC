import { expect, test } from 'bun:test'
import { avatarFormSchema, infoFormSchema, toAvatarValues, toInfoValues } from './profile-form'

const profile = {
  playerId: '22222222-2222-4222-8222-222222222222',
  email: 'ana@example.com',
  fullName: 'Ana Pérez',
  nickname: null,
  phone: '987654321',
  preferredPosition: null,
  skinTone: 1,
  hairStyle: 0,
  hairColor: 0,
  jerseyNumber: null,
}

test('untouched forms keep the profile as it was, each with its own fields', () => {
  expect(infoFormSchema.parse(toInfoValues(profile))).toEqual({
    fullName: 'Ana Pérez',
    nickname: null,
    phone: '987654321',
    preferredPosition: null,
  })
  expect(avatarFormSchema.parse(toAvatarValues(profile))).toEqual({
    skinTone: 1,
    hairStyle: 0,
    hairColor: 0,
    jerseyNumber: null,
  })
})

test('the name cannot be cleared', () => {
  const values = { ...toInfoValues(profile), fullName: '  ' }
  expect(infoFormSchema.safeParse(values).success).toBe(false)
})

test('the jersey number has to be a number', () => {
  const values = { ...toAvatarValues(profile), jerseyNumber: 'x' }
  expect(avatarFormSchema.safeParse(values).success).toBe(false)
})
