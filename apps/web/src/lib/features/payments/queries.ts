import { api, fetchFile } from '#lib/api/client.js'
import { expectSuccess, readResponse } from '#lib/api/response.js'
import {
  financialSummarySchema,
  paymentBoardSchema,
  paymentHistorySchema,
  type CreatePayment,
} from '@fallas-fc/contracts'
import { createQuery } from '@tanstack/svelte-query'

// Under the match keys, so that seat changes refresh the money too.
export const paymentKeys = {
  match: (matchId: string) => ['matches', matchId] as const,
  board: (matchId: string) => ['matches', matchId, 'payments'] as const,
  summary: (matchId: string) => ['matches', matchId, 'summary'] as const,
  history: (matchId: string, paymentId: string) =>
    ['matches', matchId, 'history', paymentId] as const,
}

const match = api.matches[':matchId']
const payment = api.payments[':paymentId']

export const createBoardQuery = (matchId: () => string) =>
  createQuery(() => ({
    queryKey: paymentKeys.board(matchId()),
    queryFn: async () =>
      readResponse(
        await match.payments.$get({ param: { matchId: matchId() } }),
        paymentBoardSchema,
      ),
  }))

export const createSummaryQuery = (matchId: () => string) =>
  createQuery(() => ({
    queryKey: paymentKeys.summary(matchId()),
    queryFn: async () =>
      readResponse(
        await match['financial-summary'].$get({ param: { matchId: matchId() } }),
        financialSummarySchema,
      ),
  }))

export const createHistoryQuery = (matchId: () => string, paymentId: () => string) =>
  createQuery(() => ({
    queryKey: paymentKeys.history(matchId(), paymentId()),
    queryFn: async () =>
      readResponse(
        await payment.history.$get({ param: { paymentId: paymentId() } }),
        paymentHistorySchema,
      ),
  }))

export const declarePayment = async (
  matchId: string,
  values: CreatePayment,
  receipt: File | null,
) => {
  const body = new FormData()
  body.set('data', JSON.stringify(values))
  if (receipt) body.set('file', receipt)
  return readResponse(
    await fetchFile(`/matches/${matchId}/payments`, { method: 'POST', body }),
    paymentBoardSchema,
  )
}

export const registerPayment = async (matchId: string, values: CreatePayment) =>
  readResponse(
    await match.payments.manual.$post({ param: { matchId }, json: values }),
    paymentBoardSchema,
  )

export const confirmPayment = async (paymentId: string) =>
  readResponse(await payment.confirm.$post({ param: { paymentId } }), paymentBoardSchema)

export const rejectPayment = async (paymentId: string) =>
  readResponse(await payment['request-receipt'].$post({ param: { paymentId } }), paymentBoardSchema)

export const uploadReceipt = async (paymentId: string, file: File) => {
  const body = new FormData()
  body.set('file', file)
  return readResponse(
    await fetchFile(`/payments/${paymentId}/receipts`, { method: 'POST', body }),
    paymentBoardSchema,
  )
}

export const downloadReceipt = async (receiptId: string) => {
  const response = await fetchFile(`/receipts/${receiptId}/file`)
  await expectSuccess(response)
  return response.blob()
}
