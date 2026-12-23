import type { CreatePaymentAccount, PaymentAccount } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, asc, eq } from 'drizzle-orm'

const { paymentAccounts } = schema

const columns = {
  id: paymentAccounts.id,
  playerId: paymentAccounts.playerId,
  provider: paymentAccounts.provider,
  holderName: paymentAccounts.holderName,
  phone: paymentAccounts.phone,
}

export interface PaymentAccountRepository {
  listActive(teamId: string): Promise<PaymentAccount[]>
  create(teamId: string, playerId: string, account: CreatePaymentAccount): Promise<PaymentAccount>
  /** Accounts are never deleted: past payments keep their recipient. */
  deactivate(teamId: string, accountId: string): Promise<boolean>
}

export function createPaymentAccountRepository(database: Database): PaymentAccountRepository {
  const activeIn = (teamId: string) =>
    and(eq(paymentAccounts.teamId, teamId), eq(paymentAccounts.isActive, true))

  return {
    listActive: (teamId) =>
      database
        .select(columns)
        .from(paymentAccounts)
        .where(activeIn(teamId))
        .orderBy(asc(paymentAccounts.createdAt)),

    async create(teamId, playerId, account) {
      const [created] = await database
        .insert(paymentAccounts)
        .values({ ...account, teamId, playerId })
        .returning(columns)
      if (!created) throw new Error('The payment account was not created')
      return created
    },

    async deactivate(teamId, accountId) {
      const changed = await database
        .update(paymentAccounts)
        .set({ isActive: false })
        .where(and(activeIn(teamId), eq(paymentAccounts.id, accountId)))
        .returning({ id: paymentAccounts.id })
      return changed.length > 0
    },
  }
}
