import type { Match, MatchStatus, ParticipantStatus, PaymentMethod } from '@fallas-fc/contracts'

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  DRAFT: 'Borrador',
  OPEN: 'Abierto',
  FULL: 'Completo',
  CLOSED: 'Cerrado',
  FINISHED: 'Finalizado',
  CANCELLED: 'Cancelado',
}

export const PARTICIPANT_LABELS: Record<ParticipantStatus, string> = {
  CONFIRMED: 'Confirmado',
  WAITLISTED: 'En lista de espera',
  CANCELLED: 'Cancelado',
  ATTENDED: 'Asistió',
  ABSENT: 'Faltó',
}

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  YAPE: 'Yape',
  PLIN: 'Plin',
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
}

export const money = (amount: string) => `S/ ${Number(amount).toFixed(2)}`

export const isUpcoming = (match: Match) => Date.parse(match.startsAt) > Date.now()

export const takesPlayers = (match: Match) =>
  isUpcoming(match) && (match.status === 'OPEN' || match.status === 'FULL')
