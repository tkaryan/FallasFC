import type { PaymentMethod, PaymentReviewReason, PaymentStatus } from '@fallas-fc/contracts'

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

export const REVIEW_REASON_LABELS: Record<PaymentReviewReason, string> = {
  AMOUNT_MISMATCH: 'Importe diferente',
  UNREADABLE_RECEIPT: 'Comprobante ilegible',
  INVALID_RECIPIENT: 'Destinatario incorrecto',
  DUPLICATED_RECEIPT: 'Comprobante repetido',
  INVALID_DATE: 'Fecha incoherente',
  ANALYSIS_FAILED: 'No se pudo analizar',
  MISSING_INFORMATION: 'Faltan datos',
}
