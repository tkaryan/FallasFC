import type { Team } from '@fallas-fc/contracts'
import { createApp, type AppDependencies } from '../app'
import type { AuthIdentity } from '../modules/auth'
import { createHealthService } from '../modules/health'
import type { TeamRepository } from '../modules/teams'

export const testIdentity: AuthIdentity = {
  userId: '11111111-1111-4111-8111-111111111111',
  email: 'jugador@example.com',
  suggestedName: 'Jugador Uno',
}

export const authorized = { headers: { Authorization: 'Bearer valid-token' } }

const notUsed = () => Promise.reject(new Error('Not expected in this test'))

export const fakeTeamRepository = (overrides: Partial<TeamRepository> = {}): TeamRepository => ({
  findForMember: () => Promise.resolve(null),
  listForMember: notUsed,
  transfer: notUsed,
  remove: notUsed,
  invite: notUsed,
  accept: notUsed,
  create: notUsed,
  update: notUsed,
  findSettings: notUsed,
  updateSettings: notUsed,
  ...overrides,
})

/** App with in-memory dependencies. The only valid token is `valid-token`. */
export function createTestApp(overrides: Partial<AppDependencies> = {}) {
  return createApp({
    healthService: createHealthService({ ping: () => Promise.resolve() }),
    profileService: { get: notUsed, update: notUsed },
    matchService: {
      create: notUsed,
      listForTeam: notUsed,
      listForPlayer: notUsed,
      get: notUsed,
      update: notUsed,
      participants: notUsed,
      join: notUsed,
      signUp: notUsed,
      undoSignUp: notUsed,
      leave: notUsed,
      addGuest: notUsed,
      removeParticipant: notUsed,
      markAttendance: notUsed,
      invite: notUsed,
      previewInvitation: notUsed,
      acceptInvitation: notUsed,
      closeDue: notUsed,
    },
    enrollmentService: { signUp: notUsed },
    lineupService: { get: notUsed, save: notUsed },
    cardService: { get: notUsed, rate: notUsed },
    statsService: {
      match: notUsed,
      record: notUsed,
      vote: notUsed,
      ranking: notUsed,
      player: notUsed,
    },
    paymentService: {
      board: notUsed,
      summary: notUsed,
      declare: notUsed,
      declaredMatch: notUsed,
      registerManual: notUsed,
      confirm: notUsed,
      sendBack: notUsed,
      history: notUsed,
      uploadReceipt: notUsed,
      receipt: notUsed,
    },
    push: {
      publicKey: null,
      repository: {
        subscribe: notUsed,
        unsubscribe: notUsed,
        removeSubscription: notUsed,
        claim: notUsed,
        markSent: notUsed,
        markFailed: notUsed,
      },
    },
    notificationRepository: {
      list: notUsed,
      unreadCount: notUsed,
      markRead: notUsed,
      markAllRead: notUsed,
      remove: notUsed,
      removeRead: notUsed,
    },
    memberService: { list: notUsed, add: notUsed, setRole: notUsed, remove: notUsed },
    paymentAccountRepository: { listActive: notUsed, create: notUsed, deactivate: notUsed },
    playerRepository: { findVisible: notUsed },
    teamRepository: fakeTeamRepository(),
    tokenVerifier: {
      verify: (token) => Promise.resolve(token === 'valid-token' ? testIdentity : null),
    },
    webOrigins: ['http://localhost:5173'],
    ...overrides,
  })
}

/** Team repository holding a single membership. */
export const teamRepositoryWith = (team: Team) =>
  fakeTeamRepository({
    findForMember: (teamId, userId) =>
      Promise.resolve(teamId === team.id && userId === testIdentity.userId ? team : null),
  })
