import type {
  CreatePayment,
  FinancialSummary,
  PaymentBoard,
  PaymentHistory,
  PaymentStatus,
} from '@fallas-fc/contracts'
import { needsReceipt, RECEIPT_MAX_PER_PAYMENT } from '@fallas-fc/contracts'
import { ApiException } from '../../../shared/api-exception'
import { SEATED, type MatchRecord, type MatchRepository } from '../../matches'
import type { TeamRepository } from '../../teams'
import type {
  Debtor,
  PaymentLedger,
  PaymentRecord,
  PaymentRepository,
} from '../repositories/payment.repository'
import { storedAnalysisSchema } from '../analysis/stored-analysis'
import type { ReceiptStorage } from '../storage/receipt-storage'
import { fromCents, sumCents, toCents } from './money'
import { imageTypeOf, sha256Of } from './receipt-file'

export interface Viewer {
  userId: string
  playerId: string
}

export interface PaymentService {
  board(matchId: string, viewer: Viewer): Promise<PaymentBoard>
  summary(matchId: string, viewer: Viewer): Promise<FinancialSummary>
  /** Everything but cash needs its receipt. */
  declare(
    matchId: string,
    viewer: Viewer,
    values: CreatePayment,
    receipt: Uint8Array | null,
    options?: { allowWaitlisted?: boolean },
  ): Promise<PaymentBoard>
  /** Match of a payment that the viewer already sent with this key. */
  declaredMatch(viewer: Viewer, idempotencyKey: string): Promise<string | null>
  registerManual(matchId: string, viewer: Viewer, values: CreatePayment): Promise<PaymentBoard>
  confirm(paymentId: string, viewer: Viewer): Promise<PaymentBoard>
  sendBack(paymentId: string, viewer: Viewer): Promise<PaymentBoard>
  history(paymentId: string, viewer: Viewer): Promise<PaymentHistory>
  uploadReceipt(paymentId: string, viewer: Viewer, content: Uint8Array): Promise<PaymentBoard>
  receipt(receiptId: string, viewer: Viewer): Promise<{ content: Blob; mimeType: string }>
}

export interface PaymentServiceDependencies {
  payments: PaymentRepository
  matches: Pick<MatchRepository, 'find'>
  teams: Pick<TeamRepository, 'findForMember' | 'findSettings'>
  storage: ReceiptStorage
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

function analysisView(stored: unknown) {
  const analysis = storedAnalysisSchema.safeParse(stored).data
  if (!analysis) return null
  const pending = analysis.state === 'RUNNING' || analysis.state === 'RETRY'
  return { pending, reading: analysis.reading ?? null }
}

export function createPaymentService({
  payments,
  matches,
  teams,
  storage,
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
          reviewReason: p.reviewReason,
          receiptIds: p.receiptIds,
          analysis: canManage ? analysisView(p.analysis) : null,
          canUpload:
            acceptsPayments &&
            p.status !== 'CONFIRMED' &&
            p.receiptIds.length < RECEIPT_MAX_PER_PAYMENT &&
            (canManage || p.payerId === viewer.playerId),
        })),
    }
  }

  /** Stored first: an orphan file is harmless, a row pointing to nothing is not. */
  async function store(folder: string, uploadedById: string, content: Uint8Array) {
    const mimeType = imageTypeOf(content)
    const storagePath = `${folder}/${crypto.randomUUID()}`
    await storage.put(storagePath, content, mimeType)
    return {
      uploadedById,
      storagePath,
      sha256: sha256Of(content),
      mimeType,
      sizeBytes: content.length,
    }
  }
  type StoredReceipt = Awaited<ReturnType<typeof store>>

  /** Attaches the image and tells whoever has to know. */
  async function attach(
    ledger: PaymentLedger,
    match: MatchRecord,
    payment: Pick<PaymentRecord, 'id' | 'status' | 'payerId' | 'payerName' | 'amount'>,
    receipt: StoredReceipt,
    isNew = false,
  ) {
    const duplicate = await ledger.isDuplicateImage(receipt.sha256, payment.id)
    await ledger.addReceipt(
      payment,
      { ...receipt, paymentId: payment.id },
      duplicate ? 'DUPLICATED_RECEIPT' : null,
    )
    if (isNew || payment.status !== 'REVIEW' || duplicate) {
      const admins = await ledger.adminPlayerIds()
      await ledger.notify(
        admins.filter((id) => id !== receipt.uploadedById),
        {
          type: duplicate ? 'RECEIPT_DUPLICATED' : 'PAYMENT_TO_REVIEW',
          title: duplicate ? '🟡 Comprobante repetido' : '🟡 Pago por revisar',
          body: `${payment.payerName}: S/ ${payment.amount} en ${match.name}.`,
        },
      )
    }
    if (duplicate) {
      await ledger.notify([payment.payerId], {
        type: 'RECEIPT_DUPLICATED',
        title: '🟡 Tu pago está en revisión',
        body: 'La imagen ya se había usado en otro pago. Un administrador lo revisará.',
      })
    }
  }

  async function create(
    matchId: string,
    viewer: Viewer,
    values: CreatePayment,
    { manual = false, allowWaitlisted = false, receipt = null as Uint8Array | null },
  ) {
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
    if (!manual && !receipt && needsReceipt(values.method)) {
      throw fail(409, 'RECEIPT_REQUIRED', 'Adjunta la captura del pago.')
    }
    const stored =
      receipt && (await store(`${matchId}/${values.idempotencyKey}`, viewer.playerId, receipt))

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
        if (!holdsSeat(participant) && !(allowWaitlisted && participant.status === 'WAITLISTED')) {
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

      const amount = fromCents(toCents(match.pricePerPerson) * selected.length)
      const usesWallet = values.method === 'YAPE' || values.method === 'PLIN'
      const id = await ledger.create(
        {
          payerId,
          paymentAccountId: usesWallet ? match.paymentAccountId : null,
          amount,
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
      if (manual) {
        if (payerId !== viewer.playerId)
          await ledger.notify([payerId], confirmedNotice(amount, match))
      } else if (stored) {
        const payment = { id, status: 'REVIEW' as const, payerId, payerName: first.name, amount }
        await attach(ledger, match, payment, stored, true)
      } else {
        const admins = await ledger.adminPlayerIds()
        await ledger.notify(
          admins.filter((adminId) => adminId !== viewer.playerId),
          {
            type: 'PAYMENT_TO_REVIEW',
            title: '🟡 Pago por revisar',
            body: `${first.name}: S/ ${amount} en ${match.name}.`,
          },
        )
      }
    })
    return board(matchId, viewer)
  }

  const confirmedNotice = (amount: string, match: MatchRecord) => ({
    type: 'PAYMENT_CONFIRMED',
    title: '✅ Pago confirmado',
    body: `Registramos tu pago de S/ ${amount} para ${match.name}.`,
  })

  async function requireMatch(matchId: string) {
    const match = await matches.find(matchId)
    if (!match) throw matchNotFound()
    return match
  }

  /** The payment, only for whoever made it or administers the match. */
  async function ownPayment(paymentId: string, viewer: Viewer) {
    const found = await payments.find(paymentId)
    if (!found) throw paymentNotFound()
    const { match, canManage } = await access(found.matchId, viewer).catch(() => {
      throw paymentNotFound()
    })
    if (!canManage && found.payerId !== viewer.playerId) throw paymentNotFound()
    return { match, canManage }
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
      await ledger.notify(
        [payment.payerId],
        status === 'CONFIRMED'
          ? confirmedNotice(payment.amount, await requireMatch(found.matchId))
          : {
              type: 'PAYMENT_REJECTED',
              title: '📷 Revisa tu pago',
              body: `Tu pago de S/ ${payment.amount} volvió a pendiente. Sube un nuevo comprobante.`,
            },
      )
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

    declare: (matchId, viewer, values, receipt, options) =>
      create(matchId, viewer, values, { ...options, receipt }),
    declaredMatch: (viewer, key) => payments.findDeclared(viewer.playerId, key),
    registerManual: (matchId, viewer, values) => create(matchId, viewer, values, { manual: true }),
    confirm: (paymentId, viewer) => review(paymentId, viewer, 'CONFIRMED'),
    sendBack: (paymentId, viewer) => review(paymentId, viewer, 'PENDING'),

    async uploadReceipt(paymentId, viewer, content) {
      const { match } = await ownPayment(paymentId, viewer)
      if (match.status === 'DRAFT' || match.status === 'CANCELLED') {
        throw fail(409, 'PAYMENTS_CLOSED', 'Este partido no recibe pagos.')
      }
      const stored = await store(`${match.id}/${paymentId}`, viewer.playerId, content)

      await payments.locked(match.id, async (ledger) => {
        const payment = ledger.payments.find((p) => p.id === paymentId)
        if (!payment) throw paymentNotFound()
        if (payment.status === 'CONFIRMED') {
          throw fail(409, 'ALREADY_PAID', 'Este pago ya está confirmado.')
        }
        if (payment.receiptIds.length >= RECEIPT_MAX_PER_PAYMENT) {
          throw fail(409, 'TOO_MANY_RECEIPTS', 'Ya no se pueden subir más imágenes a este pago.')
        }
        // A rejected payment only comes back if nobody else covered those players meanwhile.
        const others = ledger.payments.filter((p) => p.id !== paymentId)
        if (payment.participantIds.some((id) => coverage(others, id))) {
          throw fail(409, 'ALREADY_PAID', 'Ya hay otro pago registrado de estos jugadores.')
        }

        await attach(ledger, match, payment, stored)
      })
      return board(match.id, viewer)
    },

    async receipt(receiptId, viewer) {
      const receipt = await payments.findReceipt(receiptId)
      if (!receipt) throw fail(404, 'RECEIPT_NOT_FOUND', 'No encontramos este comprobante.')
      await ownPayment(receipt.paymentId, viewer)
      const content = await storage.get(receipt.storagePath)
      if (!content) throw fail(404, 'RECEIPT_NOT_FOUND', 'No encontramos este comprobante.')
      return { content, mimeType: receipt.mimeType }
    },

    async history(paymentId, viewer) {
      const found = await payments.find(paymentId)
      if (!found) throw paymentNotFound()
      const { canManage } = await access(found.matchId, viewer)
      if (!canManage && found.payerId !== viewer.playerId) throw paymentNotFound()
      return payments.history(paymentId)
    },
  }
}
