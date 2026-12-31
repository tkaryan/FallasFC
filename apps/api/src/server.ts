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
import {
  createLineupRepository,
  createLineupService,
  createMatchRepository,
  createMatchService,
} from './modules/matches'
import {
  createCardRepository,
  createCardService,
  createStatsRepository,
  createStatsService,
} from './modules/stats'
import {
  createDeliveryService,
  createNotificationRepository,
  createPushRepository,
  createWebPushSender,
} from './modules/notifications'
import {
  createAnalysisRepository,
  createAnalysisService,
  createEnrollmentService,
  createLocalAnalyzer,
  createLocalReceiptStorage,
  createOpenRouterAnalyzer,
  createPaymentRepository,
  createPaymentService,
  createSupabaseReceiptStorage,
} from './modules/payments'
import {
  createMemberRepository,
  createMemberService,
  createPaymentAccountRepository,
  createTeamRepository,
} from './modules/teams'

const env = parseEnv(process.env)
const database = createDatabase(env.DATABASE_URL)

const receiptStorage =
  env.RECEIPT_STORAGE === 'supabase'
    ? createSupabaseReceiptStorage({
        url: env.SUPABASE_URL,
        secretKey: env.SUPABASE_SECRET_KEY ?? '',
        bucket: env.SUPABASE_RECEIPTS_BUCKET,
      })
    : createLocalReceiptStorage(env.RECEIPTS_DIR)

const pushRepository = createPushRepository(database)
const vapid =
  env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT
    ? {
        publicKey: env.VAPID_PUBLIC_KEY,
        privateKey: env.VAPID_PRIVATE_KEY,
        subject: env.VAPID_SUBJECT,
      }
    : null

const matchService = createMatchService({
  matches: createMatchRepository(database),
  teams: createTeamRepository(database),
  paymentAccounts: createPaymentAccountRepository(database),
})

const paymentService = createPaymentService({
  payments: createPaymentRepository(database),
  matches: createMatchRepository(database),
  teams: createTeamRepository(database),
  storage: receiptStorage,
})

const app = createApp({
  enrollmentService: createEnrollmentService({ matches: matchService, payments: paymentService }),
  lineupService: createLineupService({
    lineups: createLineupRepository(database),
    matches: matchService,
  }),
  cardService: createCardService({
    cards: createCardRepository(database),
    stats: createStatsRepository(database),
  }),
  push: { repository: pushRepository, publicKey: vapid?.publicKey ?? null },
  notificationRepository: createNotificationRepository(database),
  healthService: createHealthService(createHealthRepository(database)),
  statsService: createStatsService({
    stats: createStatsRepository(database),
    matches: createMatchRepository(database),
    teams: createTeamRepository(database),
  }),
  matchService,
  paymentService,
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

const CLOSING_INTERVAL_MS = 60_000
let closing: Promise<void> | null = null
const closeDue = () => {
  closing ??= matchService
    .closeDue()
    .catch((error: unknown) => {
      console.error('Closing matches failed', error instanceof Error ? error.name : 'unknown')
    })
    .finally(() => {
      closing = null
    })
}
closeDue()
const closingTimer = setInterval(closeDue, CLOSING_INTERVAL_MS)

const DELIVERY_INTERVAL_MS = 10_000
let delivering: Promise<void> | null = null
const delivery = vapid && createDeliveryService(pushRepository, createWebPushSender(vapid))
const deliveryTimer =
  delivery &&
  setInterval(() => {
    delivering ??= delivery
      .deliverPending()
      .catch((error: unknown) => {
        console.error('Push delivery failed', error instanceof Error ? error.name : 'unknown')
      })
      .finally(() => {
        delivering = null
      })
  }, DELIVERY_INTERVAL_MS)

const ANALYSIS_INTERVAL_MS = 5_000
let analyzing: Promise<void> | null = null
const analyzer =
  env.AI_PROVIDER === 'local'
    ? createLocalAnalyzer(env.OCR_PYTHON, env.OCR_SCRIPT)
    : env.AI_PROVIDER === 'openrouter' && env.OPENROUTER_API_KEY && env.AI_MODEL
      ? createOpenRouterAnalyzer({
          apiKey: env.OPENROUTER_API_KEY,
          model: env.AI_MODEL,
        })
      : null
const analysis = analyzer
  ? createAnalysisService({
      analyzer,
      analyses: createAnalysisRepository(database),
      payments: createPaymentRepository(database),
      matches: createMatchRepository(database),
      storage: receiptStorage,
      autoConfirm: env.AI_AUTO_CONFIRM,
      dailyLimit: env.AI_DAILY_LIMIT,
    })
  : null
const analysisTimer =
  analysis &&
  setInterval(() => {
    analyzing ??= analysis
      .analyzeNext()
      .catch((error: unknown) => {
        console.error('Analysis worker failed', error instanceof Error ? error.name : 'unknown')
      })
      .finally(() => {
        analyzing = null
      })
  }, ANALYSIS_INTERVAL_MS)

async function shutdown() {
  clearInterval(closingTimer)
  if (analysisTimer) clearInterval(analysisTimer)
  if (deliveryTimer) clearInterval(deliveryTimer)
  await closing
  await delivering
  await server.stop()
  await database.$client.close()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())
