import type {
  CreatePayment,
  FinancialSummary,
  PaymentBoard,
  PaymentHistory,
  PaymentStatus,
} from '@fallas-fc/contracts'
import { ApiException } from '../../../shared/api-exception'
import { SEATED, type MatchRecord, type MatchRepository } from '../../matches'
import type { TeamRepository } from '../../teams'
import type { Debtor, PaymentRecord, PaymentRepository } from '../repositories/payment.repository'
import { fromCents, sumCents, toCents } from './money'

export interface Viewer {
  userId: string
  playerId: string
}

export interface PaymentService {
  board(matchId: string, viewer: Viewer): Promise<PaymentBoard>
  summary(matchId: string, viewer: Viewer): Promise<FinancialSummary>
  declare(matchId: string, viewer: Viewer, values: CreatePayment): Promise<PaymentBoard>
  registerManual(matchId: string, viewer: Viewer, values: CreatePayment): Promise<PaymentBoard>
  confirm(paymentId: string, viewer: Viewer): Promise<PaymentBoard>
  sendBack(paymentId: string, viewer: Viewer): Promise<PaymentBoard>
  history(paymentId: string, viewer: Viewer): Promise<PaymentHistory>
}

export interface PaymentServiceDependencies {
  payments: PaymentRepository
  matches: Pick<MatchRepository, 'find'>
  teams: Pick<TeamRepository, 'findForMember' | 'findSettings'>
}

const fail = (status: 403 | 404 | 409, code: string, message: string) =>
  new ApiException(status, code, message)
const matchNotFound = () => fail(404, 'MATCH_NOT_FOUND', 'No encontramos este partido.')
const paymentNotFound = () => fail(404, 'PAYMENT_NOT_FOUND', 'No encontramos este pago.')
const adminOnly = () => fail(403, 'FORBIDDEN', 'Solo un administrador puede hacer esto.')

const holdsSeat = (participant: Debtor) => SEATED.includes(participant.status)

/** The payment that covers a participant: confirmed wins over one still under review. */
function coverage(payments: PaymentRecord[], participantId: string) {
  const own = payments.filter((payment) => payment.participantIds.includes(participantId))
  return (
    own.find((payment) => payment.status === 'CONFIRMED') ??
    own.find((payment) => payment.status === 'REVIEW')
  )
}

/** A player pays for themselves and for the guests they brought. */
const paysFor = (participant: Debtor, playerId: string) =>
  participant.playerId === playerId || participant.invitedById === playerId

export function createPaymentService({
  payments,
  matches,
  teams,
}: PaymentServiceDependencies): PaymentService {
  async function access(matchId: string, viewer: Viewer) {
    const match = await matches.find(matchId)
    if (!match) throw matchNotFound()
    const role = (await teams.findForMember(match.teamId, viewer.userId))?.role ?? null
    const canManage = role === 'OWNER' || role === 'ADMIN'
    const participants = await payments.participants(matchId)
    const takesPart = participants.some(
      (p) => p.status !== 'CANCELLED' && p.playerId === viewer.playerId,
    )
    const paid = (await payments.list(matchId)).some((p) => p.payerId === viewer.playerId)
    if ((!role && !takesPart && !paid) || (match.status === 'DRAFT' && !canManage)) {
      throw matchNotFound()
    }
    return { match, canManage, participants }
  }

  async function methodsOf(match: MatchRecord) {
    const settings = await teams.findSettings(match.teamId)
    if (!settings) throw new Error('The team has no settings')
    return settings.paymentMethods
  }

  async function board(matchId: string, viewer: Viewer): Promise<PaymentBoard> {
    const { match, canManage, participants } = await access(matchId, viewer)
    const all = await payments.list(matchId)
    const names = new Map(participants.map((p) => [p.id, p.name]))
    const acceptsPayments = match.status !== 'DRAFT' && match.status !== 'CANCELLED'

    const debts = participants
      .filter((p) => canManage || paysFor(p, viewer.playerId))
      .flatMap((participant) => {
        const payment = coverage(all, participant.id)
        // Whoever left without paying owes nothing.
        if (!holdsSeat(participant) && !payment) return []
        const status: PaymentStatus = payment?.status ?? 'PENDING'
        return {
          participantId: participant.id,
          name: participant.name,
          invitedByName: participant.invitedByName,
          participation: participant.status,
          amount: match.pricePerPerson,
          status,
          evidence: payment?.verificationMethod ?? null,
          canPay:
            !payment &&
            acceptsPayments &&
            toCents(match.pricePerPerson) > 0 &&
            paysFor(participant, viewer.playerId),
        }
      })

    return {
      canManage,
      methods: await methodsOf(match),
      debts,
      payments: all
        .filter((p) => canManage || p.payerId === viewer.playerId)
        .map((p) => ({
          id: p.id,
          payerName: p.payerName,
          participantNames: p.participantIds.map((id) => names.get(id) ?? ''),
          amount: p.amount,
          method: p.method,
          status: p.status,
          operationNumber: p.operationNumber,
          createdAt: p.createdAt.toISOString(),
        })),
    }
  }

  async function create(matchId: string, viewer: Viewer, values: CreatePayment, manual: boolean) {
    const { match, canManage } = await access(matchId, viewer)
    if (manual && !canManage) throw adminOnly()
    if (match.status === 'DRAFT' || match.status === 'CANCELLED') {
      throw fail(409, 'PAYMENTS_CLOSED', 'Este partido no recibe pagos.')
    }
    if (toCents(match.pricePerPerson) <= 0) {
      throw fail(409, 'NOTHING_TO_PAY', 'Este partido no tiene costo.')
    }
    if (!(await methodsOf(match)).includes(values.method)) {
      throw fail(409, 'METHOD_DISABLED', 'El equipo no acepta ese método de pago.')
    }

    await payments.locked(matchId, async (ledger) => {
      const selected = values.participantIds.map((id) => {
        const participant = ledger.participants.find((p) => p.id === id)
        if (!participant) {
          throw fail(404, 'PARTICIPANT_NOT_FOUND', 'No encontramos a este participante.')
        }
        return participant
      })
      const [first] = selected
      if (!first) return
      // Money registered by hand belongs to whoever answers for the first player.
      const payerId = manual
        ? first.hasAccount
          ? first.playerId
          : (first.invitedById ?? first.playerId)
        : viewer.playerId

      // A retried request finds its payment and changes nothing.
      const retried = ledger.payments.some(
        (p) => p.payerId === payerId && p.idempotencyKey === values.idempotencyKey,
      )
      if (retried) return

      for (const participant of selected) {
        if (!manual && !paysFor(participant, viewer.playerId)) {
          throw fail(403, 'FORBIDDEN', 'Solo puedes pagar por ti y por tus invitados.')
        }
        if (!holdsSeat(participant)) {
          throw fail(409, 'NO_SEAT', `${participant.name} no tiene un cupo confirmado.`)
        }
        if (coverage(ledger.payments, participant.id)) {
          throw fail(409, 'ALREADY_PAID', `Ya hay un pago registrado de ${participant.name}.`)
        }
      }
      const operationNumber = values.operationNumber ?? null
      if (manual && operationNumber) {
        if (await ledger.isOperationConfirmed(values.method, operationNumber)) {
          throw duplicated()
        }
      }

      const usesWallet = values.method === 'YAPE' || values.method === 'PLIN'
      await ledger.create(
        {
          payerId,
          paymentAccountId: usesWallet ? match.paymentAccountId : null,
          amount: fromCents(toCents(match.pricePerPerson) * selected.length),
          currency: match.currency,
          method: values.method,
          operationNumber,
          idempotencyKey: values.idempotencyKey,
          confirmedById: manual ? viewer.playerId : null,
          allocations: selected.map((p) => ({
            participantId: p.id,
            amount: match.pricePerPerson,
          })),
        },
        viewer.playerId,
      )
    })
    return board(matchId, viewer)
  }

  const duplicated = () =>
    fail(409, 'DUPLICATED_OPERATION', 'Ya hay un pago confirmado con ese número de operación.')

  async function review(paymentId: string, viewer: Viewer, status: 'CONFIRMED' | 'PENDING') {
    const found = await payments.find(paymentId)
    if (!found) throw paymentNotFound()
    const { canManage } = await access(found.matchId, viewer).catch(() => {
      throw paymentNotFound()
    })
    if (!canManage) throw adminOnly()

    await payments.locked(found.matchId, async (ledger) => {
      const payment = ledger.payments.find((p) => p.id === paymentId)
      if (!payment) throw paymentNotFound()
      if (payment.status === status) return
      if (status === 'CONFIRMED') {
        if (payment.status !== 'REVIEW') {
          throw fail(409, 'NOT_IN_REVIEW', 'Solo se confirman pagos en revisión.')
        }
        const { method, operationNumber } = payment
        if (operationNumber && (await ledger.isOperationConfirmed(method, operationNumber))) {
          throw duplicated()
        }
      }
      await ledger.setStatus(payment, status, viewer.playerId)
    })
    return board(found.matchId, viewer)
  }

  return {
    board,

    async summary(matchId, viewer) {
      const { match, canManage, participants } = await access(matchId, viewer)
      if (!canManage) throw adminOnly()
      const all = await payments.list(matchId)
      const total = (status: PaymentStatus) =>
        sumCents(all.filter((p) => p.status === status).map((p) => p.amount))
      const unpaid = participants.filter((p) => holdsSeat(p) && !coverage(all, p.id)).length

      const confirmed = total('CONFIRMED')
      const inReview = total('REVIEW')
      const pending = match.status === 'CANCELLED' ? 0 : unpaid * toCents(match.pricePerPerson)
      return {
        currency: match.currency,
        expected: fromCents(confirmed + inReview + pending),
        confirmed: fromCents(confirmed),
        inReview: fromCents(inReview),
        pending: fromCents(pending),
        reservationCost: match.reservationCost,
        balance: fromCents(confirmed - toCents(match.reservationCost)),
      }
    },

    declare: (matchId, viewer, values) => create(matchId, viewer, values, false),
    registerManual: (matchId, viewer, values) => create(matchId, viewer, values, true),
    confirm: (paymentId, viewer) => review(paymentId, viewer, 'CONFIRMED'),
    sendBack: (paymentId, viewer) => review(paymentId, viewer, 'PENDING'),

    async history(paymentId, viewer) {
      const found = await payments.find(paymentId)
      if (!found) throw paymentNotFound()
      const { canManage } = await access(found.matchId, viewer)
      if (!canManage && found.payerId !== viewer.playerId) throw paymentNotFound()
      return payments.history(paymentId)
    },
  }
}
