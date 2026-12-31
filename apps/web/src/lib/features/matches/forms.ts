import { fromDateTimeInput, toDateTimeInput } from '#lib/utils/date.js'
import {
  createMatchSchema,
  fullNameSchema,
  signUpSchema,
  splitCost,
  type Match,
} from '@fallas-fc/contracts'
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
    pricePerPerson: shape.pricePerPerson.unwrap(),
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

/** Fields that still change once the match is over. */
export const costsOf = ({
  reservationCost,
  pricePerPerson,
  paymentAccountId,
}: z.infer<typeof matchFormSchema>) => ({ reservationCost, pricePerPerson, paymentAccountId })

/** The price follows the cost and the seats until someone writes another one. */
export const suggestedPrice = (values: { reservationCost: string; maxParticipants: string }) =>
  splitCost(values.reservationCost.trim(), Number(values.maxParticipants))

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

export const guestField = (index: number) => `guest${String(index)}`

/** Indexable: there is one text field per possible guest. */
export const toSignUpValues = (
  maxGuests: number,
  method: string,
): Record<string, string> & { method: string } => ({
  ...Object.fromEntries(Array.from({ length: maxGuests }, (_, index) => [guestField(index), ''])),
  method,
})

/** Only the fields on screen count, so how many there are is read on each submission. */
export const signUpFormSchema = (guestCount: () => number) =>
  z.looseObject({ method: signUpSchema.shape.method }).transform((values, context) => ({
    method: values.method,
    guests: Array.from({ length: guestCount() }, (_, index) => {
      const field = guestField(index)
      const name = fullNameSchema.safeParse(values[field] ?? '')
      if (name.success) return name.data
      const message = name.error.issues[0]?.message ?? 'Ingresa el nombre.'
      context.addIssue({ code: 'custom', path: [field], message })
      return ''
    }),
  }))
