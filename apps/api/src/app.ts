import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { handleError, handleNotFound } from './middleware/error-handler'
import { createRequireAuth, type TokenVerifier } from './modules/auth'
import { createHealthRoutes, type HealthService } from './modules/health'
import {
  createMeRoutes,
  createPlayerRoutes,
  type PlayerRepository,
  type ProfileService,
} from './modules/players'
import {
  createRequireTeamRole,
  createTeamRoutes,
  type MemberService,
  type PaymentAccountRepository,
  type TeamRepository,
} from './modules/teams'

export interface AppDependencies {
  healthService: HealthService
  memberService: MemberService
  paymentAccountRepository: PaymentAccountRepository
  playerRepository: PlayerRepository
  profileService: ProfileService
  teamRepository: TeamRepository
  tokenVerifier: TokenVerifier
  webOrigins: string[]
  logRequests?: boolean
}

export function createApp({
  healthService,
  memberService,
  paymentAccountRepository,
  playerRepository,
  profileService,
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
  const teamRoutes = createTeamRoutes({
    requireAuth,
    requireTeamRole: createRequireTeamRole(teamRepository),
    profileService,
    teamRepository,
    memberService,
    paymentAccountRepository,
  })

  // Keep routes chained: Hono RPC infers the client types from this expression.
  return app
    .route('/health', createHealthRoutes(healthService))
    .route('/api/v1/me', createMeRoutes(profileService, requireAuth))
    .route('/api/v1/players', createPlayerRoutes(playerRepository, requireAuth))
    .route('/api/v1/teams', teamRoutes)
}

/** Consumed by the web app to build its typed client. */
export type AppType = ReturnType<typeof createApp>
