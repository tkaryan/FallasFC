import type { Match, SignUp } from '@fallas-fc/contracts'
import type { MatchService, SignUpTarget } from '../../matches'
import type { PaymentService, Viewer } from './payment.service'
import { imageTypeOf } from './receipt-file'

export interface EnrollmentService {
  /** Takes the seats and sends the payment with its receipt: both or neither. */
  signUp(
    target: SignUpTarget,
    viewer: Viewer,
    values: SignUp,
    receipt: Uint8Array | null,
  ): Promise<Match>
}

export interface EnrollmentServiceDependencies {
  matches: Pick<MatchService, 'signUp' | 'undoSignUp' | 'get'>
  payments: Pick<PaymentService, 'declare' | 'declaredMatch'>
}

export function createEnrollmentService({
  matches,
  payments,
}: EnrollmentServiceDependencies): EnrollmentService {
  return {
    async signUp(target, viewer, { self, guests, ...payment }, receipt) {
      // Checked first: a wrong file must not hold a seat, not even for a moment.
      imageTypeOf(receipt)
      // A retry after losing the connection must not bring the guests twice.
      const declared = await payments.declaredMatch(viewer, payment.idempotencyKey)
      if (declared) return matches.get(declared, viewer)

      const { matchId, participantIds, added } = await matches.signUp(target, viewer, {
        self,
        guests,
      })
      try {
        await payments.declare(matchId, viewer, { ...payment, participantIds }, receipt, {
          // Seats can run out while someone is paying: the money is recorded anyway.
          allowWaitlisted: true,
        })
      } catch (error) {
        await matches.undoSignUp(matchId, added)
        throw error
      }
      return matches.get(matchId, viewer)
    },
  }
}
