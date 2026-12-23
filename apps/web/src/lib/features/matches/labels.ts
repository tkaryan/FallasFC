import type { MatchStatus, ParticipantStatus } from '@fallas-fc/contracts'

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

export const money = (amount: string) => `S/ ${Number(amount).toFixed(2)}`
