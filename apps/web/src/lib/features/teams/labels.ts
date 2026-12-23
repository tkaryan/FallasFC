import type { PaymentMethod, TeamRole, WalletProvider } from '@fallas-fc/contracts'

export const ROLE_LABELS: Record<TeamRole, string> = {
  OWNER: 'Propietario',
  ADMIN: 'Administrador',
  MEMBER: 'Jugador',
}

export const WALLET_LABELS: Record<WalletProvider, string> = { YAPE: 'Yape', PLIN: 'Plin' }

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  ...WALLET_LABELS,
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
}
