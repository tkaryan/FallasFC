import type { PaymentStatus } from '@fallas-fc/contracts'

/** What waits for a decision goes first; the rest keeps the order of the server. */
export const reviewFirst = <Item extends { status: PaymentStatus }>(payments: readonly Item[]) =>
  payments.toSorted((a, b) => Number(b.status === 'REVIEW') - Number(a.status === 'REVIEW'))
