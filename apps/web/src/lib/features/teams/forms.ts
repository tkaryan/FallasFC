import {
  createTeamSchema,
  paymentMethodSchema,
  teamSettingsSchema,
  type Team,
  type TeamSettings,
} from '@fallas-fc/contracts'
import { z } from 'zod'

/** An empty text field clears the value. */
const emptyAsNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value

const { name, description, primaryColor, secondaryColor, whatsappUrl } = createTeamSchema.shape

export const teamFormSchema = z.object({
  name,
  description: z.preprocess(emptyAsNull, description),
  primaryColor: z.preprocess(emptyAsNull, primaryColor),
  secondaryColor: z.preprocess(emptyAsNull, secondaryColor),
  whatsappUrl: z.preprocess(emptyAsNull, whatsappUrl),
})

export const toTeamValues = (team?: Team) => ({
  name: team?.name ?? '',
  description: team?.description ?? '',
  primaryColor: team?.primaryColor ?? '#14532d',
  secondaryColor: team?.secondaryColor ?? '#ffffff',
  whatsappUrl: team?.whatsappUrl ?? '',
})

export const settingsFormSchema = z
  .object({
    defaultGuestLimit: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : value),
      teamSettingsSchema.shape.defaultGuestLimit,
    ),
    YAPE: z.boolean(),
    PLIN: z.boolean(),
    CASH: z.boolean(),
    TRANSFER: z.boolean(),
    paymentValidationMode: teamSettingsSchema.shape.paymentValidationMode,
  })
  .transform(({ defaultGuestLimit, paymentValidationMode, ...enabled }) => ({
    defaultGuestLimit,
    paymentValidationMode,
    paymentMethods: paymentMethodSchema.options.filter((method) => enabled[method]),
  }))
  .refine((settings) => settings.paymentMethods.length > 0, {
    path: ['paymentMethods'],
    error: 'Elige al menos un método de pago.',
  })

export const toSettingsValues = ({
  defaultGuestLimit,
  paymentMethods,
  paymentValidationMode,
}: TeamSettings) => ({
  paymentValidationMode,
  defaultGuestLimit: String(defaultGuestLimit),
  YAPE: paymentMethods.includes('YAPE'),
  PLIN: paymentMethods.includes('PLIN'),
  CASH: paymentMethods.includes('CASH'),
  TRANSFER: paymentMethods.includes('TRANSFER'),
})
