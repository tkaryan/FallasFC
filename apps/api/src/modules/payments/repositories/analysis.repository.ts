import type { PaymentMethod } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, asc, eq, gt, isNotNull, sql } from 'drizzle-orm'
import { storedAnalysisSchema, type StoredAnalysis } from '../analysis/stored-analysis'

const { matches, paymentAccounts, paymentReceipts, payments } = schema

export interface AnalysisJob {
  receiptId: string
  paymentId: string
  matchId: string
  storagePath: string
  mimeType: string
  method: PaymentMethod
  amount: string
  recipientName: string | null
  recipientPhone: string | null
  declaredAt: Date
  /** Null before the first attempt. */
  previous: StoredAnalysis | null
}

export interface AnalysisRepository {
  /** Takes one receipt that is due, and hides it from other workers for the lease. */
  claim(now: Date, leaseMs: number, model: string): Promise<AnalysisJob | null>
  save(receiptId: string, analysis: StoredAnalysis): Promise<void>
  startedSince(since: Date): Promise<number>
  analyzedReceipts(paymentId: string): Promise<number>
}

/**
 * The `bun-sql` driver encodes an object bound to `jsonb` twice, leaving a JSON string that the
 * `->>` operator cannot read. Binding it as text avoids that.
 */
const asJsonb = (value: StoredAnalysis) => sql`${JSON.stringify(value)}::text::jsonb`

export function createAnalysisRepository(database: Database): AnalysisRepository {
  const state = sql`${paymentReceipts.analysis}->>'state'`
  const count = async (condition: ReturnType<typeof and>) => {
    const [row] = await database
      .select({ total: sql<number>`count(*)::int` })
      .from(paymentReceipts)
      .where(condition)
    return row?.total ?? 0
  }

  return {
    claim: (now, leaseMs, model) =>
      database.transaction(async (tx) => {
        const [row] = await tx
          .select({
            receiptId: paymentReceipts.id,
            paymentId: payments.id,
            matchId: payments.matchId,
            storagePath: paymentReceipts.storagePath,
            mimeType: paymentReceipts.mimeType,
            method: payments.method,
            amount: payments.amount,
            recipientName: paymentAccounts.holderName,
            recipientPhone: paymentAccounts.phone,
            declaredAt: payments.createdAt,
            analysis: paymentReceipts.analysis,
          })
          .from(paymentReceipts)
          .innerJoin(payments, eq(payments.id, paymentReceipts.paymentId))
          .innerJoin(matches, eq(matches.id, payments.matchId))
          .innerJoin(
            schema.teams,
            and(eq(schema.teams.id, matches.teamId), sql`${schema.teams.deletedAt} is null`),
          )
          .leftJoin(paymentAccounts, eq(paymentAccounts.id, payments.paymentAccountId))
          .where(
            and(
              eq(matches.paymentValidationMode, 'AI_ASSISTED'),
              eq(payments.status, 'REVIEW'),
              sql`${payments.reviewReason} is distinct from 'DUPLICATED_RECEIPT'`,
              // Turning the analysis on must not send old receipts anywhere.
              gt(paymentReceipts.createdAt, new Date(now.getTime() - 24 * 60 * 60_000)),
              sql`(${paymentReceipts.analysis} is null or (${state} in ('RUNNING', 'RETRY') and ${paymentReceipts.analysis}->>'nextAttemptAt' <= ${now.toISOString()}))`,
            ),
          )
          .orderBy(asc(paymentReceipts.createdAt))
          .limit(1)
          .for('update', { of: paymentReceipts, skipLocked: true })
        if (!row) return null

        const { analysis, ...job } = row
        const previous = storedAnalysisSchema.safeParse(analysis).data ?? null
        await tx
          .update(paymentReceipts)
          .set({
            analysis: asJsonb({
              state: 'RUNNING',
              model,
              attempts: (previous?.attempts ?? 0) + 1,
              startedAt: previous?.startedAt ?? now.toISOString(),
              nextAttemptAt: new Date(now.getTime() + leaseMs).toISOString(),
            }),
          })
          .where(eq(paymentReceipts.id, job.receiptId))
        return { ...job, previous }
      }),

    async save(receiptId, analysis) {
      await database
        .update(paymentReceipts)
        .set({ analysis: asJsonb(analysis) })
        .where(eq(paymentReceipts.id, receiptId))
    },

    startedSince: (since) =>
      count(sql`${paymentReceipts.analysis}->>'startedAt' >= ${since.toISOString()}`),

    analyzedReceipts: (paymentId) =>
      count(and(eq(paymentReceipts.paymentId, paymentId), isNotNull(paymentReceipts.analysis))),
  }
}
