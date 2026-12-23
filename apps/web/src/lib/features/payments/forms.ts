import { createPaymentSchema, paymentMethodSchema } from '@fallas-fc/contracts'
import { z } from 'zod'

/** One checkbox per participant, plus how it was paid. */
/** Indexable: the checkboxes are named after participant ids. */
export const toPaymentValues = (
  participantIds: string[],
  preselect: boolean,
  method: string,
): Record<string, string | boolean> & { method: string; operationNumber: string } => ({
  ...Object.fromEntries(participantIds.map((id) => [id, preselect])),
  method,
  operationNumber: '',
})

export const paymentFormSchema = (participantIds: string[]) =>
  z
    .looseObject({
      method: paymentMethodSchema,
      operationNumber: z.preprocess(
        (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
        createPaymentSchema.shape.operationNumber,
      ),
    })
    .transform((values) => ({
      method: values.method,
      operationNumber: values.operationNumber ?? null,
      participantIds: participantIds.filter((id) => values[id] === true),
    }))
    .refine((values) => values.participantIds.length > 0, {
      path: ['participantIds'],
      error: 'Elige al menos un jugador.',
    })
