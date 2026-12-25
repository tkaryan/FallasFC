import type { PaymentReviewReason, ReceiptReading } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { createOpenRouterAnalyzer, parseReading } from '../analysis/openrouter-analyzer'
import { reviewReasonFor } from '../analysis/review-rules'
import type { StoredAnalysis } from '../analysis/stored-analysis'
import type { AnalysisJob } from '../repositories/analysis.repository'
import type { PaymentLedger, PaymentRecord } from '../repositories/payment.repository'
import { createAnalysisService } from './analysis.service'

const now = new Date('2027-01-05T12:00:00Z')
const reading: ReceiptReading = {
  isReceipt: true,
  provider: 'YAPE',
  amount: 45,
  currency: 'PEN',
  recipientName: 'Sebastián B.',
  recipientPhoneDigits: '321',
  operationNumber: '123456',
  transactionDate: '2027-01-04',
  transactionStatus: 'SUCCESS',
}
const expected = {
  amount: '45.00',
  recipientName: 'Sebastian Beltran Ruiz',
  recipientPhone: '987654321',
  declaredAt: now,
}

describe('review rules', () => {
  test('finds nothing wrong with a matching receipt', () => {
    expect(reviewReasonFor(reading, expected, now)).toBeNull()
  })

  test('accepts a name cut with an asterisk, as Yape shows it', () => {
    expect(
      reviewReasonFor({ ...reading, recipientName: 'Sebastian Bel*' }, expected, now),
    ).toBeNull()
  })

  test.each<[Partial<ReceiptReading>, PaymentReviewReason]>([
    [{ isReceipt: false }, 'UNREADABLE_RECEIPT'],
    [{ operationNumber: null }, 'MISSING_INFORMATION'],
    [{ transactionStatus: 'FAILED' as const }, 'MISSING_INFORMATION'],
    [{ amount: 44.99 }, 'AMOUNT_MISMATCH'],
    [{ currency: 'USD' }, 'AMOUNT_MISMATCH'],
    [{ recipientName: 'Carlos B.' }, 'INVALID_RECIPIENT'],
    [{ recipientPhoneDigits: '999' }, 'INVALID_RECIPIENT'],
    [{ transactionDate: '2027-01-06' }, 'INVALID_DATE'],
    [{ transactionDate: '2026-11-01' }, 'INVALID_DATE'],
  ])('sends %o to review', (change, reason) => {
    expect(reviewReasonFor({ ...reading, ...change }, expected, now)).toBe(reason)
  })
})

describe('recipient number', () => {
  test('is optional, and only its last three digits are kept', () => {
    const without = { ...reading, recipientPhoneDigits: undefined }
    const read = (digits?: string) =>
      parseReading(JSON.stringify({ ...without, recipientPhoneDigits: digits }))
    expect(read().recipientPhoneDigits).toBeNull()
    expect(read('*** *** 321').recipientPhoneDigits).toBe('321')
    expect(reviewReasonFor(read(), expected, now)).toBeNull()
  })
})

describe('OpenRouter analyzer', () => {
  const reply = (content: string, status = 200) =>
    createOpenRouterAnalyzer({
      apiKey: 'key',
      model: 'some/model',
      send: () =>
        Promise.resolve(Response.json({ choices: [{ message: { content } }] }, { status })),
    }).analyze(new Uint8Array([1]), 'image/png')

  test('reads the object even inside a code block', async () => {
    const answer = '```json\n' + JSON.stringify(reading) + '\n```'
    expect(await reply(answer)).toEqual(reading)
  })

  test('rejects errors and answers that do not fit the schema', () => {
    expect(reply('{}', 429)).rejects.toThrow('429')
    expect(reply('I cannot help')).rejects.toThrow('not valid')
    expect(() => parseReading('{"isReceipt":"yes"}')).toThrow()
  })
})

function setup(options: { autoConfirm?: boolean; fails?: boolean; attempts?: number } = {}) {
  const log: string[] = []
  const saved: StoredAnalysis[] = []
  const payment = {
    id: 'pay',
    status: 'REVIEW',
    payerId: 'ana',
    payerName: 'Ana',
    amount: '45.00',
  } as PaymentRecord
  const ledger: Partial<PaymentLedger> = {
    payments: [payment],
    isOperationConfirmed: () => Promise.resolve(false),
    adminPlayerIds: () => Promise.resolve(['admin']),
    setStatus: (_, status, actorId) =>
      Promise.resolve(void log.push(`${status} ${String(actorId)}`)),
    setReviewReason: (_, reason) => Promise.resolve(void log.push(`reason ${String(reason)}`)),
    notify: (ids, notice) => Promise.resolve(void log.push(`${notice.type} ${ids.join()}`)),
  }
  const previous = options.attempts
    ? { state: 'RETRY' as const, model: 'm', attempts: options.attempts, startedAt: '' }
    : null
  const job: AnalysisJob = {
    receiptId: 'r',
    paymentId: 'pay',
    matchId: 'match',
    storagePath: 'x',
    mimeType: 'image/png',
    method: 'YAPE',
    ...expected,
    previous,
  }
  const service = createAnalysisService({
    analyzer: {
      model: 'm',
      analyze: () => (options.fails ? Promise.reject(new Error('down')) : Promise.resolve(reading)),
    },
    analyses: {
      claim: () => Promise.resolve(job),
      save: (_, analysis) => Promise.resolve(void saved.push(analysis)),
      startedSince: () => Promise.resolve(0),
      analyzedReceipts: () => Promise.resolve(1),
    },
    payments: { locked: (_, work) => work(ledger as PaymentLedger) },
    matches: { find: () => Promise.resolve({ name: 'Partido' } as never) },
    storage: { put: () => Promise.resolve(), get: () => Promise.resolve(new Blob(['x'])) },
    autoConfirm: options.autoConfirm ?? false,
    dailyLimit: 10,
    clock: () => now,
  })
  return { service, log, saved }
}

describe('receipt analysis', () => {
  test('leaves the confirmation to an administrator by default', async () => {
    const { service, log, saved } = setup()
    await service.analyzeNext()
    expect(log).toEqual(['reason null'])
    expect(saved[0]).toMatchObject({ state: 'DONE', reading })
  })

  test('confirms as the system when automatic confirmation is on', async () => {
    const { service, log } = setup({ autoConfirm: true })
    await service.analyzeNext()
    expect(log).toEqual(['CONFIRMED null', 'PAYMENT_CONFIRMED ana'])
  })

  test('retries a failing service and then asks for a manual review', async () => {
    const first = setup({ fails: true })
    await first.service.analyzeNext()
    expect(first.log).toEqual([])
    expect(first.saved[0]).toMatchObject({ state: 'RETRY', attempts: 1 })

    const last = setup({ fails: true, attempts: 2 })
    await last.service.analyzeNext()
    expect(last.log).toContain('reason ANALYSIS_FAILED')
    expect(last.saved[0]).toMatchObject({ state: 'FAILED', attempts: 3 })
  })
})
