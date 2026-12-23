import type { PaymentMethod, PaymentStatus } from '@fallas-fc/contracts'

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: '⚪ Pendiente',
  REVIEW: '🟡 Revisión',
  CONFIRMED: '🟢 Confirmado',
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  YAPE: 'Yape',
  PLIN: 'Plin',
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
}

export const soles = (amount: string) => `S/ ${amount}`
