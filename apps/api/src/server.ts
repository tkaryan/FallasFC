import { createDatabase } from '@fallas-fc/database'
import { createApp } from './app'
import { parseEnv } from './config/env'
import { createSupabaseTokenVerifier } from './modules/auth'
import { createHealthRepository, createHealthService } from './modules/health'
import {
  createPlayerRepository,
  createProfileRepository,
  createProfileService,
} from './modules/players'
import { createMatchRepository, createMatchService } from './modules/matches'
import { createPaymentRepository, createPaymentService } from './modules/payments'
import {
  createMemberRepository,
  createMemberService,
  createPaymentAccountRepository,
  createTeamRepository,
} from './modules/teams'

const env = parseEnv(process.env)
const database = createDatabase(env.DATABASE_URL)

const app = createApp({
  healthService: createHealthService(createHealthRepository(database)),
  matchService: createMatchService({
    matches: createMatchRepository(database),
    teams: createTeamRepository(database),
    paymentAccounts: createPaymentAccountRepository(database),
  }),
  paymentService: createPaymentService({
    payments: createPaymentRepository(database),
    matches: createMatchRepository(database),
    teams: createTeamRepository(database),
  }),
  memberService: createMemberService(createMemberRepository(database)),
  paymentAccountRepository: createPaymentAccountRepository(database),
  playerRepository: createPlayerRepository(database),
  profileService: createProfileService(createProfileRepository(database)),
  teamRepository: createTeamRepository(database),
  tokenVerifier: createSupabaseTokenVerifier({
    url: env.SUPABASE_URL,
    publishableKey: env.SUPABASE_PUBLISHABLE_KEY,
  }),
  webOrigins: env.WEB_ORIGINS,
  logRequests: true,
})

const server = Bun.serve({ port: env.API_PORT, fetch: app.fetch })
console.log(`API listening on ${server.url.href}`)

async function shutdown() {
  await server.stop()
  await database.$client.close()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())
