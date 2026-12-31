import { needsReceipt, splitCost } from '@fallas-fc/contracts'
import type {
  Attendance,
  CreateMatch,
  Invitation,
  InvitationPreview,
  Match,
  MatchSummary,
  Participant,
  PaymentMethod,
  TeamRole,
  UpdateMatch,
} from '@fallas-fc/contracts'
import { ApiException } from '../../../shared/api-exception'
import type { PaymentAccountRepository, TeamRepository } from '../../teams'
import type {
  LockedMatch,
  MatchRecord,
  MatchRepository,
  MatchValues,
  ParticipantRecord,
} from '../repositories/match.repository'
import {
  canChangeStatus,
  canEdit,
  isActive,
  isOver,
  rebalance,
  seatedCount,
  statusForNewcomer,
} from './match-rules'

export interface Viewer {
  userId: string
  playerId: string
}

/** The match itself, or the invitation that leads to it. */
export type SignUpTarget = { matchId: string } | { token: string }

interface People {
  self: boolean
  guests: string[]
}

export interface MatchService {
  create(teamId: string, viewer: Viewer, values: CreateMatch): Promise<Match>
  listForTeam(teamId: string, role: TeamRole): Promise<MatchSummary[]>
  listForPlayer(viewer: Viewer): Promise<MatchSummary[]>
  get(matchId: string, viewer: Viewer): Promise<Match>
  update(matchId: string, viewer: Viewer, changes: UpdateMatch): Promise<Match>
  participants(matchId: string, viewer: Viewer): Promise<Participant[]>
  join(matchId: string, viewer: Viewer): Promise<Match>
  /**
   * Signs up people whose payment comes with its receipt. Without one, `join`, `addGuest` and
   * `acceptInvitation` refuse to give a seat that has a price.
   */
  signUp(
    target: SignUpTarget,
    viewer: Viewer,
    people: People,
  ): Promise<{ matchId: string; participantIds: string[]; added: string[] }>
  /** Frees the seats of a sign-up whose payment could not be recorded. */
  undoSignUp(matchId: string, participantIds: string[]): Promise<void>
  leave(matchId: string, viewer: Viewer): Promise<Match>
  addGuest(matchId: string, viewer: Viewer, fullName: string): Promise<Match>
  removeParticipant(matchId: string, participantId: string, viewer: Viewer): Promise<void>
  markAttendance(
    matchId: string,
    participantId: string,
    viewer: Viewer,
    status: Attendance,
  ): Promise<void>
  invite(matchId: string, viewer: Viewer, participantId?: string): Promise<Invitation>
  previewInvitation(token: string): Promise<InvitationPreview>
  acceptInvitation(token: string, viewer: Viewer): Promise<Match>
  /** Runs periodically: matches close and finish by the clock. */
  closeDue(): Promise<void>
}

export interface MatchServiceDependencies {
  matches: MatchRepository
  teams: Pick<TeamRepository, 'findForMember' | 'findSettings'>
  paymentAccounts: Pick<PaymentAccountRepository, 'listActive'>
  now?: () => Date
}

const fail = (status: 403 | 404 | 409, code: string, message: string) =>
  new ApiException(status, code, message)
const matchNotFound = () => fail(404, 'MATCH_NOT_FOUND', 'No encontramos este partido.')
const invalidInvitation = () =>
  fail(404, 'INVITATION_INVALID', 'La invitación ya no está disponible.')

export function createMatchService({
  matches,
  teams,
  paymentAccounts,
  now = () => new Date(),
}: MatchServiceDependencies): MatchService {
  const hasStarted = (match: MatchRecord) => match.startsAt <= now()

  const roleIn = async (teamId: string, userId: string) =>
    (await teams.findForMember(teamId, userId))?.role ?? null

  /** Members see their team's matches; anyone else only those they are signed up for. */
  async function access(matchId: string, viewer: Viewer) {
    const match = await matches.find(matchId)
    if (!match) throw matchNotFound()
    const [role, participants] = await Promise.all([
      roleIn(match.teamId, viewer.userId),
      matches.participants(matchId),
    ])
    const own = participants.find((p) => p.playerId === viewer.playerId && isActive(p))
    const canManage = role === 'OWNER' || role === 'ADMIN'
    if ((!role && !own) || (match.status === 'DRAFT' && !canManage)) throw matchNotFound()
    return { match, participants, role, own, canManage }
  }

  async function locked<T>(matchId: string, work: (match: LockedMatch) => Promise<T>) {
    const result = await matches.locked(matchId, async (lockedMatch) => ({
      value: await work(lockedMatch),
    }))
    if (!result) throw matchNotFound()
    return result.value
  }

  /** Methods that prove a payment. Empty when the match is free or only takes cash. */
  async function receiptMethodsOf(match: MatchRecord): Promise<PaymentMethod[]> {
    if (Number(match.pricePerPerson) <= 0) return []
    const settings = await teams.findSettings(match.teamId)
    return settings?.paymentMethods.filter(needsReceipt) ?? []
  }

  const givesSeat = (match: MatchRecord, participants: ParticipantRecord[]) =>
    statusForNewcomer({ match, participants }) === 'CONFIRMED'

  async function get(matchId: string, viewer: Viewer): Promise<Match> {
    const { match, participants, role, own, canManage } = await access(matchId, viewer)
    const recipient = match.paymentAccountId
      ? await matches.recipient(match.paymentAccountId)
      : null
    return {
      ...match,
      startsAt: match.startsAt.toISOString(),
      endsAt: match.endsAt.toISOString(),
      confirmedCount: seatedCount(participants),
      recipient,
      receiptMethods:
        canManage || !givesSeat(match, participants) ? [] : await receiptMethodsOf(match),
      viewer: {
        hasPaid: participants.some((p) => p.playerId === viewer.playerId && p.hasPaid),
        canManage,
        isMember: role !== null,
        status: own?.status ?? null,
        guestsUsed: guestsOf(participants, viewer.playerId),
      },
    }
  }

  const signedUp = (match: MatchRecord, seat: 'CONFIRMED' | 'WAITLISTED') => ({
    type: 'SIGNED_UP',
    title: seat === 'CONFIRMED' ? '⚽ Estás inscrito' : '⏳ Estás en lista de espera',
    body: match.name,
  })

  const guestsOf = (participants: ParticipantRecord[], playerId: string) =>
    participants.filter((p) => p.invitedById === playerId && isActive(p)).length

  function ensureAcceptsPlayers(match: MatchRecord) {
    const open = match.status === 'OPEN' || match.status === 'FULL'
    if (!open || hasStarted(match)) {
      throw fail(409, 'MATCH_NOT_OPEN', 'Este partido no está recibiendo inscripciones.')
    }
  }

  function seatFor(lockedMatch: LockedMatch) {
    const status = statusForNewcomer(lockedMatch)
    if (!status) throw fail(409, 'MATCH_FULL', 'Ya no quedan cupos.')
    return status
  }

  function ensureGuestRoom({ match, participants }: LockedMatch, inviterId: string) {
    if (guestsOf(participants, inviterId) >= match.guestLimit) {
      throw fail(409, 'GUEST_LIMIT', `El límite es de ${match.guestLimit} invitados por jugador.`)
    }
  }

  async function ensureAccount(teamId: string, accountId: string | null | undefined) {
    if (!accountId) return
    const accounts = await paymentAccounts.listActive(teamId)
    if (!accounts.some((account) => account.id === accountId)) {
      throw fail(404, 'ACCOUNT_NOT_FOUND', 'No encontramos esta cuenta.')
    }
  }

  function ensureSchedule(startsAt: Date, endsAt: Date) {
    if (endsAt <= startsAt) {
      throw fail(409, 'INVALID_SCHEDULE', 'El partido debe terminar después de empezar.')
    }
  }

  async function findUsableInvitation(token: string) {
    const invitation = await matches.findInvitation(token)
    if (!invitation || invitation.revokedAt || invitation.expiresAt <= now()) {
      throw invalidInvitation()
    }
    const match = await matches.find(invitation.matchId)
    // Whoever left the team can no longer bring people in.
    if (!match || !invitation.inviterUserId) throw invalidInvitation()
    if (!(await roleIn(match.teamId, invitation.inviterUserId))) throw invalidInvitation()
    return { invitation, match }
  }

  /** The only way in: one transaction, whoever it is for. */
  async function enter(
    target: SignUpTarget,
    viewer: Viewer,
    { self, guests }: People,
    hasReceipt: boolean,
  ) {
    const found = 'token' in target ? await findUsableInvitation(target.token) : null
    const { match, role } = found
      ? { match: found.match, role: await roleIn(found.match.teamId, viewer.userId) }
      : await access('matchId' in target ? target.matchId : '', viewer)
    if (found?.invitation.participantId) throw invalidInvitation()
    if (!role && guests.length > 0) {
      throw fail(403, 'FORBIDDEN', 'Solo los integrantes pueden llevar invitados.')
    }
    // Outsiders only get in through an invitation, as guests of whoever sent it.
    const invitedById = role ? null : found?.invitation.createdById
    if (invitedById === undefined) {
      throw fail(403, 'FORBIDDEN', 'Necesitas una invitación para inscribirte.')
    }
    // Administrators collect the money, so they do not send receipts to themselves.
    const isExempt = hasReceipt || role === 'OWNER' || role === 'ADMIN'
    const asksReceipt = !isExempt && (await receiptMethodsOf(match)).length > 0

    return locked(match.id, async (lockedMatch) => {
      ensureAcceptsPlayers(lockedMatch.match)
      const isIn = (p: ParticipantRecord) => p.playerId === viewer.playerId && isActive(p)
      const before = new Set(lockedMatch.participants.filter(isActive).map((p) => p.id))

      function takeSeat(hasPaid: boolean) {
        const seat = seatFor(lockedMatch)
        if (asksReceipt && !hasPaid && seat === 'CONFIRMED') {
          throw fail(409, 'RECEIPT_REQUIRED', 'Envía la captura del pago para inscribirte.')
        }
        return seat
      }

      if (self && !lockedMatch.participants.some(isIn)) {
        if (invitedById) ensureGuestRoom(lockedMatch, invitedById)
        const previous = lockedMatch.participants.find((p) => p.playerId === viewer.playerId)
        const seat = takeSeat(previous?.hasPaid ?? false)
        await lockedMatch.join(viewer.playerId, invitedById, seat)
        await lockedMatch.notify([viewer.playerId], signedUp(lockedMatch.match, seat))
      }
      for (const fullName of guests) {
        ensureGuestRoom(lockedMatch, viewer.playerId)
        const seat = takeSeat(false)
        await lockedMatch.addGuest(fullName, viewer.playerId, seat)
        await lockedMatch.notify([viewer.playerId], {
          type: 'GUEST_ADDED',
          title: seat === 'CONFIRMED' ? '⚽ Invitado inscrito' : '⏳ Invitado en lista de espera',
          body: `${fullName} en ${lockedMatch.match.name}.`,
        })
      }
      await rebalance(lockedMatch)

      const added = lockedMatch.participants
        .filter((p) => isActive(p) && !before.has(p.id))
        .map((p) => p.id)
      const own = self ? lockedMatch.participants.find(isIn)?.id : undefined
      return {
        matchId: match.id,
        added,
        participantIds: [...new Set([...(own ? [own] : []), ...added])],
      }
    })
  }

  return {
    signUp: (target, viewer, people) => enter(target, viewer, people, true),

    async undoSignUp(matchId, participantIds) {
      await locked(matchId, async (lockedMatch) => {
        for (const id of participantIds) await lockedMatch.setStatus(id, 'CANCELLED')
        await rebalance(lockedMatch)
      })
    },

    closeDue: () => matches.closeDue(now()),

    async create(teamId, viewer, values) {
      const startsAt = new Date(values.startsAt)
      const endsAt = new Date(values.endsAt)
      ensureSchedule(startsAt, endsAt)
      await ensureAccount(teamId, values.paymentAccountId)
      const settings = await teams.findSettings(teamId)
      if (!settings) throw new Error('The team has no settings')

      const matchId = await matches.create({
        teamId,
        organizerId: viewer.playerId,
        name: values.name,
        startsAt,
        endsAt,
        venueName: values.venueName,
        venueUrl: values.venueUrl ?? null,
        reservationCost: values.reservationCost,
        pricePerPerson:
          values.pricePerPerson ??
          splitCost(values.reservationCost, values.maxParticipants) ??
          '0.00',
        maxParticipants: values.maxParticipants,
        guestLimit: values.guestLimit ?? settings.defaultGuestLimit,
        waitlistEnabled: values.waitlistEnabled ?? true,
        paymentAccountId: values.paymentAccountId ?? null,
        paymentValidationMode: settings.paymentValidationMode,
      })
      return get(matchId, viewer)
    },

    listForTeam: (teamId, role) => matches.listForTeam(teamId, role !== 'MEMBER'),

    listForPlayer: (viewer) => matches.listForPlayer(viewer.playerId, now()),

    get,

    async update(matchId, viewer, sent) {
      const { status, startsAt, endsAt, ...values } = sent
      const { match, canManage } = await access(matchId, viewer)
      if (!canManage) throw fail(403, 'FORBIDDEN', 'Solo un administrador puede hacer esto.')
      await ensureAccount(match.teamId, values.paymentAccountId)

      await locked(matchId, async (lockedMatch) => {
        const current = lockedMatch.match
        if (!canEdit(current.status, Object.keys(sent))) {
          throw fail(
            409,
            'MATCH_OVER',
            'De un partido terminado solo se cambian los costos; de uno cancelado, nada.',
          )
        }
        // Zod leaves absent fields out, so only what was sent is here.
        const changes = { ...values } as Partial<MatchValues>
        if (startsAt) changes.startsAt = new Date(startsAt)
        if (endsAt) changes.endsAt = new Date(endsAt)
        const next = { ...current, ...changes }
        ensureSchedule(next.startsAt, next.endsAt)
        if (next.maxParticipants < seatedCount(lockedMatch.participants)) {
          throw fail(409, 'CAPACITY_TOO_LOW', 'Ya hay más jugadores confirmados que ese cupo.')
        }

        if (status && status !== current.status) {
          if (!canChangeStatus(current.status, status)) {
            throw fail(409, 'INVALID_STATUS', 'El partido no puede pasar a ese estado.')
          }
          if (status === 'OPEN' && next.startsAt <= now()) {
            throw fail(409, 'MATCH_IN_THE_PAST', 'Cambia la fecha antes de publicar el partido.')
          }
          changes.status = status
        }
        if (changes.status === 'CANCELLED') {
          await lockedMatch.notify(
            lockedMatch.participants
              .filter((p) => isActive(p) && p.playerId !== viewer.playerId)
              .map((p) => p.playerId),
            {
              type: 'MATCH_CANCELLED',
              title: '❌ Partido cancelado',
              body: `${current.name} se canceló.`,
            },
          )
        }
        if (Object.keys(changes).length > 0) await lockedMatch.update(changes)
        await rebalance(lockedMatch)
      })
      return get(matchId, viewer)
    },

    async participants(matchId, viewer) {
      const { match, participants, canManage } = await access(matchId, viewer)
      return participants.filter(isActive).map((p) => ({
        id: p.id,
        name: p.name,
        status: p.status,
        invitedByName: p.invitedByName,
        isSelf: p.playerId === viewer.playerId,
        canLinkGuest:
          !p.hasAccount &&
          p.invitedById === viewer.playerId &&
          match.status !== 'DRAFT' &&
          match.status !== 'CANCELLED',
        canMarkAttendance:
          canManage &&
          hasStarted(match) &&
          match.status !== 'CANCELLED' &&
          match.status !== 'DRAFT' &&
          p.status !== 'WAITLISTED',
        canRemove:
          (canManage ? match.status !== 'CANCELLED' : !isOver(match.status)) &&
          p.playerId !== viewer.playerId &&
          (canManage || p.invitedById === viewer.playerId),
      }))
    },

    async join(matchId, viewer) {
      await enter({ matchId }, viewer, { self: true, guests: [] }, false)
      return get(matchId, viewer)
    },

    async leave(matchId, viewer) {
      const { match, role } = await access(matchId, viewer)
      await locked(matchId, async (lockedMatch) => {
        const own = lockedMatch.participants.find((p) => p.playerId === viewer.playerId)
        if (!own || !isActive(own)) return
        if (isOver(lockedMatch.match.status) || hasStarted(lockedMatch.match)) {
          throw fail(409, 'MATCH_STARTED', 'Ya no puedes salir de este partido.')
        }
        // Guests without an account cannot stay on their own.
        const leaving = lockedMatch.participants.filter(
          (p) =>
            isActive(p) &&
            (p.id === own.id || (p.invitedById === viewer.playerId && !p.hasAccount)),
        )
        for (const participant of leaving) {
          await lockedMatch.setStatus(participant.id, 'CANCELLED')
        }
        await rebalance(lockedMatch)
      })
      // An outsider who leaves can no longer read the match.
      if (role) return get(matchId, viewer)
      return {
        ...match,
        startsAt: match.startsAt.toISOString(),
        endsAt: match.endsAt.toISOString(),
        confirmedCount: 0,
        recipient: null,
        receiptMethods: [],
        viewer: { hasPaid: false, canManage: false, isMember: false, status: null, guestsUsed: 0 },
      }
    },

    async addGuest(matchId, viewer, fullName) {
      await enter({ matchId }, viewer, { self: false, guests: [fullName] }, false)
      return get(matchId, viewer)
    },

    async removeParticipant(matchId, participantId, viewer) {
      const { canManage } = await access(matchId, viewer)
      await locked(matchId, async (lockedMatch) => {
        const target = lockedMatch.participants.find((p) => p.id === participantId)
        if (!target || !isActive(target)) {
          throw fail(404, 'PARTICIPANT_NOT_FOUND', 'No encontramos a este participante.')
        }
        if (!canManage && target.invitedById !== viewer.playerId) {
          throw fail(403, 'FORBIDDEN', 'No tienes permiso para quitar a este participante.')
        }
        const { status } = lockedMatch.match
        // Matches finish on their own, so whoever did not come can still be taken out.
        if (canManage ? status === 'CANCELLED' : isOver(status)) {
          throw fail(409, 'MATCH_OVER', 'Un partido terminado o cancelado no se puede cambiar.')
        }
        await lockedMatch.setStatus(participantId, 'CANCELLED')
        await rebalance(lockedMatch)
      })
    },

    async markAttendance(matchId, participantId, viewer, status) {
      const { canManage } = await access(matchId, viewer)
      if (!canManage) throw fail(403, 'FORBIDDEN', 'Solo un administrador puede pasar lista.')
      await locked(matchId, async (current) => {
        const player = current.participants.find((p) => p.id === participantId)
        if (
          !player ||
          !isActive(player) ||
          player.status === 'WAITLISTED' ||
          !hasStarted(current.match) ||
          ['DRAFT', 'CANCELLED'].includes(current.match.status)
        ) {
          throw fail(
            409,
            'INVALID_ATTENDANCE',
            'No se puede marcar asistencia en esta participación.',
          )
        }
        await current.setStatus(participantId, status)
      })
    },

    async invite(matchId, viewer, participantId) {
      const { match, role } = await access(matchId, viewer)
      if (!role) throw fail(403, 'FORBIDDEN', 'Solo los integrantes pueden invitar.')
      if (!participantId) ensureAcceptsPlayers(match)
      else if (match.status === 'CANCELLED' || match.status === 'DRAFT') throw invalidInvitation()
      const expiresAt = participantId ? new Date(now().getTime() + 7 * 86400000) : match.startsAt
      if (participantId) {
        const player = (await matches.participants(matchId)).find((p) => p.id === participantId)
        if (
          !player ||
          player.hasAccount ||
          !isActive(player) ||
          player.invitedById !== viewer.playerId
        )
          throw invalidInvitation()
      }
      const bytes = crypto.getRandomValues(new Uint8Array(32))
      const token = Buffer.from(bytes).toString('base64url')
      await matches.createInvitation({
        matchId,
        participantId,
        createdById: viewer.playerId,
        token,
        expiresAt,
      })
      return { token, expiresAt: expiresAt.toISOString() }
    },

    async previewInvitation(token) {
      const { invitation, match } = await findUsableInvitation(token)
      return {
        matchId: match.id,
        linksGuest: Boolean(invitation.participantId),
        matchName: match.name,
        teamName: match.teamName,
        inviterName: invitation.inviterName,
        startsAt: match.startsAt.toISOString(),
        venueName: match.venueName,
        pricePerPerson: match.pricePerPerson,
        currency: match.currency,
        recipient: match.paymentAccountId ? await matches.recipient(match.paymentAccountId) : null,
        receiptMethods:
          invitation.participantId || !givesSeat(match, await matches.participants(match.id))
            ? []
            : await receiptMethodsOf(match),
      }
    },

    async acceptInvitation(token, viewer) {
      const { invitation, match } = await findUsableInvitation(token)
      if (!invitation.participantId) {
        await enter({ token }, viewer, { self: true, guests: [] }, false)
        return get(match.id, viewer)
      }

      await locked(match.id, async (lockedMatch) => {
        const { status } = lockedMatch.match
        if (status === 'CANCELLED' || status === 'DRAFT') throw invalidInvitation()
        const target = lockedMatch.participants.find((p) => p.id === invitation.participantId)
        if (target?.playerId === viewer.playerId) return
        if (
          !target ||
          target.hasAccount ||
          !isActive(target) ||
          target.invitedById !== invitation.createdById
        ) {
          throw invalidInvitation()
        }
        const isRegistered = lockedMatch.participants.some((p) => p.playerId === viewer.playerId)
        if (isRegistered || viewer.playerId === target.invitedById) {
          throw fail(
            409,
            'ALREADY_REGISTERED',
            'Tu cuenta ya tiene una participación o es la del anfitrión.',
          )
        }
        await lockedMatch.linkGuest(target.id, viewer.playerId)
      })
      return get(match.id, viewer)
    },
  }
}
