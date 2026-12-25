import type { PaymentReviewReason, ReceiptReading } from '@fallas-fc/contracts'
import type { MatchRepository } from '../../matches'
import type { ReceiptAnalyzer } from '../analysis/receipt-analyzer'
import { reviewReasonFor } from '../analysis/review-rules'
import type { AnalysisJob, AnalysisRepository } from '../repositories/analysis.repository'
import type { PaymentLedger, PaymentRepository } from '../repositories/payment.repository'
import type { ReceiptStorage } from '../storage/receipt-storage'

const MAX_ATTEMPTS = 3
const MAX_RECEIPTS_PER_PAYMENT = 3
const LEASE_MS = 5 * 60_000
const RETRY_MS = 60_000

const REASONS: Record<PaymentReviewReason, string> = {
  AMOUNT_MISMATCH: 'importe diferente',
  UNREADABLE_RECEIPT: 'imagen no identificada',
  INVALID_RECIPIENT: 'destinatario distinto',
  DUPLICATED_RECEIPT: 'operación repetida',
  INVALID_DATE: 'fecha incoherente',
  ANALYSIS_FAILED: 'no se pudo analizar',
  MISSING_INFORMATION: 'faltan datos',
}

export interface AnalysisDependencies {
  analyzer: ReceiptAnalyzer
  analyses: AnalysisRepository
  payments: Pick<PaymentRepository, 'locked'>
  matches: Pick<MatchRepository, 'find'>
  storage: ReceiptStorage
  /** Off by default: a screenshot can be edited, so an administrator confirms. */
  autoConfirm: boolean
  dailyLimit: number
  clock?: () => Date
}

export function createAnalysisService({
  analyzer,
  analyses,
  payments,
  matches,
  storage,
  autoConfirm,
  dailyLimit,
  clock = () => new Date(),
}: AnalysisDependencies) {
  /** Writes the outcome on the payment, unless someone already resolved it. */
  async function apply(job: AnalysisJob, reading: ReceiptReading | null) {
    const match = await matches.find(job.matchId)
    if (!match) return
    await payments.locked(job.matchId, async (ledger: PaymentLedger) => {
      const payment = ledger.payments.find((p) => p.id === job.paymentId)
      if (payment?.status !== 'REVIEW') return

      let reason: PaymentReviewReason | null = reading
        ? reviewReasonFor(
            reading,
            {
              amount: job.amount,
              recipientName: job.recipientName,
              recipientPhone: job.recipientPhone,
              declaredAt: job.declaredAt,
            },
            clock(),
          )
        : 'ANALYSIS_FAILED'
      const operationNumber = reading?.operationNumber ?? null
      if (
        !reason &&
        operationNumber &&
        (await ledger.isOperationConfirmed(job.method, operationNumber))
      ) {
        reason = 'DUPLICATED_RECEIPT'
      }

      if (!reason && autoConfirm) {
        await ledger.setStatus(payment, 'CONFIRMED', null, operationNumber)
        await ledger.notify([payment.payerId], {
          type: 'PAYMENT_CONFIRMED',
          title: '✅ Pago confirmado',
          body: `Registramos tu pago de S/ ${payment.amount} para ${match.name}.`,
        })
        return
      }

      await ledger.setReviewReason(payment.id, reason)
      if (!reason) return
      const admins = await ledger.adminPlayerIds()
      await ledger.notify(
        admins.filter((id) => id !== payment.payerId),
        {
          type: 'PAYMENT_TO_REVIEW',
          title: '🟡 Pago por revisar',
          body: `${payment.payerName}: S/ ${payment.amount}, ${REASONS[reason]}.`,
        },
      )
      await ledger.notify([payment.payerId], {
        type: 'PAYMENT_IN_REVIEW',
        title: '🟡 Tu pago está en revisión',
        body: 'No pudimos validar tu comprobante. No necesitas volver a pagar.',
      })
    })
  }

  return {
    /** Analyzes at most one receipt, so a free model is never flooded. */
    async analyzeNext(): Promise<void> {
      const now = clock()
      const dayStart = new Date(now.getTime() - 24 * 60 * 60_000)
      if ((await analyses.startedSince(dayStart)) >= dailyLimit) return
      const job = await analyses.claim(now, LEASE_MS, analyzer.model)
      if (!job) return

      const attempts = (job.previous?.attempts ?? 0) + 1
      const record = {
        model: analyzer.model,
        attempts,
        startedAt: job.previous?.startedAt ?? now.toISOString(),
      }
      // The claim already counts this receipt.
      if ((await analyses.analyzedReceipts(job.paymentId)) > MAX_RECEIPTS_PER_PAYMENT) {
        await analyses.save(job.receiptId, { ...record, state: 'FAILED' })
        return
      }

      let reading: ReceiptReading
      try {
        const file = await storage.get(job.storagePath)
        if (!file) throw new Error('Receipt file is missing')
        reading = await analyzer.analyze(new Uint8Array(await file.arrayBuffer()), job.mimeType)
      } catch (error) {
        // Only the message of our own errors: never the image or the answer.
        console.error('Receipt analysis failed', error instanceof Error ? error.message : '')
        if (attempts < MAX_ATTEMPTS) {
          const nextAttemptAt = new Date(now.getTime() + attempts * RETRY_MS).toISOString()
          await analyses.save(job.receiptId, { ...record, state: 'RETRY', nextAttemptAt })
        } else {
          await apply(job, null)
          await analyses.save(job.receiptId, { ...record, state: 'FAILED' })
        }
        return
      }
      await apply(job, reading)
      await analyses.save(job.receiptId, { ...record, state: 'DONE', reading })
    },
  }
}
