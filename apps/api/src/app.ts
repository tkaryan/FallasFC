import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { handleError, handleNotFound } from './middleware/error-handler'
import { createRequireAuth, type TokenVerifier } from './modules/auth'
import { createHealthRoutes, type HealthService } from './modules/health'
import { createMatchRoutes, type LineupService, type MatchService } from './modules/matches'
import {
  createNotificationRoutes,
  type NotificationRepository,
  type PushSettings,
} from './modules/notifications'
import {
  createPaymentRoutes,
  type EnrollmentService,
  type PaymentService,
} from './modules/payments'
import {
  createMeRoutes,
  createPlayerRoutes,
  type PlayerRepository,
  type ProfileService,
} from './modules/players'
import { createStatsRoutes, type CardService, type StatsService } from './modules/stats'
import {
  createRequireTeamRole,
  createTeamRoutes,
  type MemberService,
  type PaymentAccountRepository,
  type TeamRepository,
} from './modules/teams'

export interface AppDependencies {
  cardService: CardService
  enrollmentService: EnrollmentService
  healthService: HealthService
  lineupService: LineupService
  matchService: MatchService
  memberService: MemberService
  notificationRepository: NotificationRepository
  push: PushSettings
  paymentAccountRepository: PaymentAccountRepository
  paymentService: PaymentService
  playerRepository: PlayerRepository
  profileService: ProfileService
  statsService: StatsService
  teamRepository: TeamRepository
  tokenVerifier: TokenVerifier
  webOrigins: string[]
  logRequests?: boolean
}

export function createApp({
  cardService,
  enrollmentService,
  healthService,
  lineupService,
  matchService,
  memberService,
  notificationRepository,
  push,
  paymentAccountRepository,
  paymentService,
  playerRepository,
  profileService,
  statsService,
  teamRepository,
  tokenVerifier,
  webOrigins,
  logRequests = false,
}: AppDependencies) {
  const app = new Hono()

  if (logRequests) app.use(logger())
  app.use(secureHeaders())
  app.use(cors({ origin: webOrigins }))
  app.onError(handleError)
  app.notFound(handleNotFound)

  const requireAuth = createRequireAuth(tokenVerifier)
  const requireTeamRole = createRequireTeamRole(teamRepository)
  const match = createMatchRoutes({
    requireAuth,
    requireTeamRole,
    profileService,
    matchService,
    lineupService,
  })
  const payment = createPaymentRoutes(
    requireAuth,
    profileService,
    paymentService,
    enrollmentService,
  )
  const teamRoutes = createTeamRoutes({
    requireAuth,
    requireTeamRole,
    profileService,
    teamRepository,
    memberService,
    paymentAccountRepository,
  })

  const stats = createStatsRoutes(
    requireAuth,
    requireTeamRole,
    profileService,
    statsService,
    cardService,
  )

  // Keep routes chained: Hono RPC infers the client types from this expression.
  return app
    .route('/health', createHealthRoutes(healthService))
    .route('/api/v1/me', createMeRoutes(profileService, requireAuth))
    .route('/api/v1/players', createPlayerRoutes(playerRepository, requireAuth))
    .route('/api/v1/players', stats.playerCards)
    .route('/api/v1/teams', teamRoutes)
    .route('/api/v1/teams', match.teamMatches)
    .route('/api/v1/teams', stats.teamRanking)
    .route('/api/v1/matches', stats.matchStats)
    .route('/api/v1/me/stats', stats.myStats)
    .route('/api/v1/matches', match.matches)
    .route('/api/v1/me/matches', match.myMatches)
    .route('/api/v1/invitations', match.invitations)
    .route('/api/v1/matches', payment.matchPayments)
    .route('/api/v1/invitations', payment.invitations)
    .route('/api/v1/payments', payment.payments)
    .route('/api/v1/receipts', payment.receipts)
    .route(
      '/api/v1/notifications',
      createNotificationRoutes(notificationRepository, push, requireAuth),
    )
}

/** Consumed by the web app to build its typed client. */
export type AppType = ReturnType<typeof createApp>
