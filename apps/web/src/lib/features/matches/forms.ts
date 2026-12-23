import { fromDateTimeInput, toDateTimeInput } from '#lib/utils/date.js'
import { createMatchSchema, type Match } from '@fallas-fc/contracts'
import { z } from 'zod'

const { shape } = createMatchSchema

const emptyAs = (empty: null | undefined, schema: z.ZodType) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? empty : value),
    schema,
  )

const toNumber = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? Number(value) : value

const localInstant = z
  .string()
  .min(1, 'Ingresa la fecha y la hora.')
  .transform((value) => fromDateTimeInput(value))

export const matchFormSchema = z
  .object({
    name: shape.name,
    startsAt: localInstant,
    endsAt: localInstant,
    venueName: shape.venueName,
    venueUrl: emptyAs(null, shape.venueUrl).pipe(shape.venueUrl),
    reservationCost: shape.reservationCost,
    pricePerPerson: shape.pricePerPerson,
    maxParticipants: z.preprocess(toNumber, shape.maxParticipants),
    guestLimit: z.preprocess(
      (value) => (value === '' ? undefined : toNumber(value)),
      shape.guestLimit,
    ),
    waitlistEnabled: z.boolean(),
    paymentAccountId: emptyAs(null, shape.paymentAccountId).pipe(shape.paymentAccountId),
  })
  .refine((match) => match.endsAt > match.startsAt, {
    path: ['endsAt'],
    error: 'Debe ser después del inicio.',
  })

export const toMatchValues = (match?: Match) => ({
  name: match?.name ?? '',
  startsAt: match ? toDateTimeInput(match.startsAt) : '',
  endsAt: match ? toDateTimeInput(match.endsAt) : '',
  venueName: match?.venueName ?? '',
  venueUrl: match?.venueUrl ?? '',
  reservationCost: match?.reservationCost ?? '',
  pricePerPerson: match?.pricePerPerson ?? '',
  maxParticipants: match ? String(match.maxParticipants) : '14',
  guestLimit: match ? String(match.guestLimit) : '',
  waitlistEnabled: match?.waitlistEnabled ?? true,
  paymentAccountId: match?.paymentAccountId ?? '',
})
