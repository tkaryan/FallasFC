import { describe, expect, test } from 'bun:test'
import { settingsFormSchema, teamFormSchema, toSettingsValues, toTeamValues } from './forms'

describe('team forms', () => {
  test('empty optional fields are cleared', () => {
    expect(teamFormSchema.parse({ ...toTeamValues(), name: ' Fallas ' })).toMatchObject({
      name: 'Fallas',
      description: null,
      whatsappUrl: null,
    })
  })

  test('only accepts WhatsApp links', () => {
    const values = { ...toTeamValues(), name: 'Fallas', whatsappUrl: 'https://evil.test/x' }
    expect(teamFormSchema.safeParse(values).success).toBe(false)
  })

  const settings = toSettingsValues({
    defaultGuestLimit: 2,
    paymentMethods: ['YAPE', 'CASH'],
    paymentValidationMode: 'MANUAL',
  })

  test('turns the checkboxes into the enabled methods', () => {
    expect(settingsFormSchema.parse(settings)).toEqual({
      defaultGuestLimit: 2,
      paymentMethods: ['YAPE', 'CASH'],
      paymentValidationMode: 'MANUAL',
    })
  })

  test.each(['', '1.5', '11', '-1'])('rejects %p as guest limit', (defaultGuestLimit) => {
    expect(settingsFormSchema.safeParse({ ...settings, defaultGuestLimit }).success).toBe(false)
  })

  test('requires one payment method', () => {
    const none = { ...settings, YAPE: false, CASH: false }
    expect(settingsFormSchema.safeParse(none).success).toBe(false)
  })
})
