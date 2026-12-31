import type {
  ParticipantStatus,
  PaymentHistory,
  PaymentMethod,
  PaymentReviewReason,
  PaymentStatus,
  VerificationMethod,
} from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm'
import { notifyPlayers, type Notice } from '../../notifications'

const {
  matches,
  matchParticipants,
  paymentAllocations,
  paymentHistory,
  paymentReceipts,
  payments,
  players,
  teamMembers,
} = schema

export interface Debtor {
  id: string
  playerId: string
  name: string
  invitedById: string | null
  invitedByName: string | null
  hasAccount: boolean
  status: ParticipantStatus
}

export interface PaymentRecord {
  id: string
  matchId: string
  payerId: string
  payerName: string
  amount: string
  method: PaymentMethod
  status: PaymentStatus
  verificationMethod: VerificationMethod | null
  operationNumber: string | null
  idempotencyKey: string
  createdAt: Date
  participantIds: string[]
  reviewReason: PaymentReviewReason | null
  receiptIds: string[]
  /** Stored analysis of the latest receipt, not validated yet. */
  analysis: unknown
}

export interface NewReceipt {
  paymentId: string
  uploadedById: string
  storagePath: string
  sha256: string
  mimeType: string
  sizeBytes: number
}

export interface NewPayment {
  payerId: string
  paymentAccountId: string | null
  amount: string
  currency: string
  method: PaymentMethod
  operationNumber: string | null
  idempotencyKey: string
  /** Present when an administrator registers it as already received. */
  confirmedById: string | null
  allocations: { participantId: string; amount: string }[]
}

/** The payments of a match, locked against other changes to its seats or its money. */
export interface PaymentLedger {
  participants: Debtor[]
  payments: PaymentRecord[]
  isOperationConfirmed(method: PaymentMethod, operationNumber: string): Promise<boolean>
  /** Returns the id of the new payment. */
  create(payment: NewPayment, actorId: string): Promise<string>
  /** Confirms, or sends back to pending, and records who did it. */
  setStatus(
    payment: PaymentRecord,
    status: 'CONFIRMED' | 'PENDING',
    /** Null when the system confirms it from the receipt. */
    actorId: string | null,
    operationNumber?: string | null,
  ): Promise<void>
  setReviewReason(paymentId: string, reason: PaymentReviewReason | null): Promise<void>
  /** Whether this exact image was already attached to another payment. */
  isDuplicateImage(sha256: string, paymentId: string): Promise<boolean>
  /** Attaches the image and leaves the payment waiting for review. */
  addReceipt(
    payment: Pick<PaymentRecord, 'id' | 'status'>,
    receipt: NewReceipt,
    reviewReason: PaymentReviewReason | null,
  ): Promise<void>
  adminPlayerIds(): Promise<string[]>
  notify(playerIds: string[], notice: Omit<Notice, 'matchId'>): Promise<void>
}

export interface PaymentRepository {
  participants(matchId: string): Promise<Debtor[]>
  list(matchId: string): Promise<PaymentRecord[]>
  find(paymentId: string): Promise<{ matchId: string; payerId: string } | null>
  /** Match of the payment that this player already sent with this key. */
  findDeclared(payerId: string, idempotencyKey: string): Promise<string | null>
  history(paymentId: string): Promise<PaymentHistory>
  findReceipt(
    receiptId: string,
  ): Promise<{ paymentId: string; storagePath: string; mimeType: string } | null>
  locked<T>(matchId: string, work: (ledger: PaymentLedger) => Promise<T>): Promise<T>
}

const displayName = sql<string>`coalesce(${players.nickname}, ${players.fullName})`

export function createPaymentRepository(database: Database): PaymentRepository {
  type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]
  type Executor = Database | Transaction

  async function participantsOf(executor: Executor, matchId: string): Promise<Debtor[]> {
    const rows = await executor
      .select({
        id: matchParticipants.id,
        playerId: matchParticipants.playerId,
        name: displayName,
        invitedById: matchParticipants.invitedById,
        invitedByName: sql<string | null>`(
          select coalesce(inviter.nickname, inviter.full_name) from players as inviter
          where inviter.id = ${matchParticipants.invitedById}
        )`,
        userId: players.userId,
        status: matchParticipants.status,
      })
      .from(matchParticipants)
      .innerJoin(players, eq(players.id, matchParticipants.playerId))
      .where(eq(matchParticipants.matchId, matchId))
      .orderBy(asc(matchParticipants.joinedAt), asc(matchParticipants.id))
    return rows.map(({ userId, ...row }) => ({ ...row, hasAccount: userId !== null }))
  }

  async function paymentsOf(executor: Executor, matchId: string): Promise<PaymentRecord[]> {
    const rows = await executor
      .select({
        id: payments.id,
        matchId: payments.matchId,
        payerId: payments.payerId,
        payerName: displayName,
        amount: payments.amount,
        method: payments.method,
        status: payments.status,
        verificationMethod: payments.verificationMethod,
        operationNumber: payments.operationNumber,
        idempotencyKey: payments.idempotencyKey,
        createdAt: payments.createdAt,
        reviewReason: payments.reviewReason,
      })
      .from(payments)
      .innerJoin(players, eq(players.id, payments.payerId))
      .where(eq(payments.matchId, matchId))
      .orderBy(desc(payments.createdAt))
    if (rows.length === 0) return []

    const allocations = await executor
      .select({
        paymentId: paymentAllocations.paymentId,
        participantId: paymentAllocations.participantId,
      })
      .from(paymentAllocations)
      .where(
        inArray(
          paymentAllocations.paymentId,
          rows.map((row) => row.id),
        ),
      )
    const receipts = await executor
      .select({
        id: paymentReceipts.id,
        paymentId: paymentReceipts.paymentId,
        analysis: paymentReceipts.analysis,
      })
      .from(paymentReceipts)
      .where(
        inArray(
          paymentReceipts.paymentId,
          rows.map((row) => row.id),
        ),
      )
      .orderBy(asc(paymentReceipts.createdAt))
    return rows.map((row) => ({
      ...row,
      receiptIds: receipts.filter((r) => r.paymentId === row.id).map((r) => r.id),
      analysis: receipts.findLast((r) => r.paymentId === row.id)?.analysis ?? null,
      participantIds: allocations
        .filter((allocation) => allocation.paymentId === row.id)
        .map((allocation) => allocation.participantId),
    }))
  }

  return {
    participants: (matchId) => participantsOf(database, matchId),
    list: (matchId) => paymentsOf(database, matchId),

    async find(paymentId) {
      const [payment] = await database
        .select({ matchId: payments.matchId, payerId: payments.payerId })
        .from(payments)
        .where(eq(payments.id, paymentId))
      return payment ?? null
    },

    async findDeclared(payerId, idempotencyKey) {
      const [payment] = await database
        .select({ matchId: payments.matchId })
        .from(payments)
        .where(and(eq(payments.payerId, payerId), eq(payments.idempotencyKey, idempotencyKey)))
      return payment?.matchId ?? null
    },

    async findReceipt(receiptId) {
      const [receipt] = await database
        .select({
          paymentId: paymentReceipts.paymentId,
          storagePath: paymentReceipts.storagePath,
          mimeType: paymentReceipts.mimeType,
        })
        .from(paymentReceipts)
        .where(eq(paymentReceipts.id, receiptId))
      return receipt ?? null
    },

    async history(paymentId) {
      const rows = await database
        .select({
          newStatus: paymentHistory.newStatus,
          actorName: sql<string | null>`coalesce(${players.nickname}, ${players.fullName})`,
          createdAt: paymentHistory.createdAt,
        })
        .from(paymentHistory)
        .leftJoin(players, eq(players.id, paymentHistory.actorId))
        .where(eq(paymentHistory.paymentId, paymentId))
        .orderBy(asc(paymentHistory.createdAt))
      return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }))
    },

    locked: (matchId, work) =>
      database.transaction(async (tx) => {
        // The same row that sign-ups lock: seats cannot change while money is recorded.
        await tx
          .select({ id: matches.id })
          .from(matches)
          .where(eq(matches.id, matchId))
          .for('update')

        return work({
          participants: await participantsOf(tx, matchId),
          payments: await paymentsOf(tx, matchId),

          async isOperationConfirmed(method, operationNumber) {
            const found = await tx
              .select({ id: payments.id })
              .from(payments)
              .where(
                and(
                  eq(payments.method, method),
                  eq(payments.operationNumber, operationNumber),
                  eq(payments.status, 'CONFIRMED'),
                ),
              )
            return found.length > 0
          },

          async create({ allocations, confirmedById, ...values }, actorId) {
            const status = confirmedById ? 'CONFIRMED' : 'REVIEW'
            const [payment] = await tx
              .insert(payments)
              .values({
                ...values,
                matchId,
                status,
                confirmedById,
                confirmedAt: confirmedById ? new Date() : null,
                verificationMethod: confirmedById ? 'MANUAL' : null,
              })
              .returning({ id: payments.id })
            if (!payment) throw new Error('The payment was not created')
            await tx
              .insert(paymentAllocations)
              .values(allocations.map((entry) => ({ ...entry, paymentId: payment.id })))
            await tx
              .insert(paymentHistory)
              .values({ paymentId: payment.id, actorId, newStatus: status })
            return payment.id
          },

          async isDuplicateImage(sha256, paymentId) {
            const found = await tx
              .select({ id: paymentReceipts.id })
              .from(paymentReceipts)
              .where(
                and(eq(paymentReceipts.sha256, sha256), ne(paymentReceipts.paymentId, paymentId)),
              )
              .limit(1)
            return found.length > 0
          },

          async addReceipt(payment, receipt, reviewReason) {
            await tx.insert(paymentReceipts).values({ ...receipt, source: 'SCREENSHOT' })
            await tx
              .update(payments)
              .set({ status: 'REVIEW', reviewReason })
              .where(eq(payments.id, payment.id))
            if (payment.status !== 'REVIEW') {
              await tx.insert(paymentHistory).values({
                paymentId: payment.id,
                actorId: receipt.uploadedById,
                previousStatus: payment.status,
                newStatus: 'REVIEW',
              })
            }
          },

          async adminPlayerIds() {
            const rows = await tx
              .select({ playerId: teamMembers.playerId })
              .from(teamMembers)
              .innerJoin(matches, eq(matches.teamId, teamMembers.teamId))
              .where(and(eq(matches.id, matchId), inArray(teamMembers.role, ['OWNER', 'ADMIN'])))
            return rows.map((row) => row.playerId)
          },

          notify: (playerIds, notice) => notifyPlayers(tx, playerIds, { ...notice, matchId }),

          async setReviewReason(paymentId, reviewReason) {
            await tx.update(payments).set({ reviewReason }).where(eq(payments.id, paymentId))
          },

          async setStatus(payment, status, actorId, operationNumber) {
            const confirmed = status === 'CONFIRMED'
            await tx
              .update(payments)
              .set({
                status,
                confirmedById: confirmed ? actorId : null,
                reviewReason: null,
                confirmedAt: confirmed ? new Date() : null,
                verificationMethod: confirmed ? (actorId ? 'MANUAL' : 'AUTOMATIC') : null,
                ...(operationNumber ? { operationNumber } : {}),
              })
              .where(eq(payments.id, payment.id))
            await tx.insert(paymentHistory).values({
              paymentId: payment.id,
              actorId,
              previousStatus: payment.status,
              newStatus: status,
            })
          },
        })
      }),
  }
}
