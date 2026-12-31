import type { MatchStatus } from '@fallas-fc/contracts'
import { SEATED, type LockedMatch, type ParticipantRecord } from '../repositories/match.repository'

/** Status changes an administrator can make. `OPEN` and `FULL` alternate on their own. */
const TRANSITIONS: Record<MatchStatus, MatchStatus[]> = {
  DRAFT: ['OPEN'],
  OPEN: ['CLOSED', 'CANCELLED'],
  FULL: ['CLOSED', 'CANCELLED'],
  CLOSED: ['OPEN', 'FINISHED', 'CANCELLED'],
  // Matches finish on their own, also those that were never played.
  FINISHED: ['CANCELLED'],
  CANCELLED: [],
}

export const canChangeStatus = (from: MatchStatus, to: MatchStatus) =>
  TRANSITIONS[from].includes(to)

export const isOver = (status: MatchStatus) => status === 'FINISHED' || status === 'CANCELLED'

/** Costs are often settled once everyone has played. */
const COST_FIELDS = ['reservationCost', 'pricePerPerson', 'paymentAccountId', 'status']

export const canEdit = (status: MatchStatus, fields: string[]) =>
  status !== 'CANCELLED' &&
  (status !== 'FINISHED' || fields.every((field) => COST_FIELDS.includes(field)))

export const isActive = (participant: ParticipantRecord) => participant.status !== 'CANCELLED'

export const seatedCount = (participants: ParticipantRecord[]) =>
  participants.filter((participant) => SEATED.includes(participant.status)).length

/** Status for someone signing up now, or `null` when there is no room at all. */
export function statusForNewcomer({
  match,
  participants,
}: Pick<LockedMatch, 'match' | 'participants'>) {
  if (seatedCount(participants) < match.maxParticipants) return 'CONFIRMED'
  return match.waitlistEnabled ? 'WAITLISTED' : null
}

/** Fills free seats from the waitlist, oldest first, and keeps `OPEN` or `FULL` accurate. */
export async function rebalance(locked: LockedMatch) {
  const { match } = locked
  if (match.status === 'DRAFT' || isOver(match.status)) return

  let free = match.maxParticipants - seatedCount(locked.participants)
  // Copied first: changing a status reloads the list being read.
  const waiting = locked.participants.filter((participant) => participant.status === 'WAITLISTED')
  for (const participant of waiting) {
    if (free <= 0) break
    await locked.setStatus(participant.id, 'CONFIRMED')
    free -= 1
    // A guest without an account hears about it through whoever brought them.
    const recipient = participant.hasAccount ? participant.playerId : participant.invitedById
    await locked.notify(recipient ? [recipient] : [], {
      type: 'SEAT_AVAILABLE',
      title: '🎉 Hay un cupo',
      body: `${participant.name} pasó de la lista de espera a confirmado en ${match.name}.${
        Number(match.pricePerPerson) > 0 && !participant.hasPaid
          ? ' Envía la captura del pago.'
          : ''
      }`,
    })
  }

  if (match.status === 'CLOSED') return
  const status = free > 0 ? 'OPEN' : 'FULL'
  if (status !== match.status) await locked.update({ status })
}
