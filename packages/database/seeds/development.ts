/**
 * Fictitious data for local development. Safe to run more than once.
 *
 *   bun db:seed                    Creates the demo team, owned by a demo player.
 *   bun db:seed you@example.com    Also adds that account as ADMIN of the demo team.
 *                                  The account must have signed in at least once.
 */
import { eq } from 'drizzle-orm'
import { createDatabase, schema } from '../src'

const TEAM_ID = '00000000-0000-4000-8000-000000000001'
const DAY_MS = 24 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is required to seed the database')
if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed in production')

const database = createDatabase(url)
type Transaction = Parameters<Parameters<typeof database.transaction>[0]>[0]

async function createDemoTeam(tx: Transaction) {
  const [team] = await tx
    .insert(schema.teams)
    .values({
      id: TEAM_ID,
      name: 'Fallas FC (demo)',
      description: 'Equipo ficticio para desarrollo.',
      primaryColor: '#14532d',
      secondaryColor: '#ffffff',
    })
    .onConflictDoNothing()
    .returning()
  if (!team) return false

  const [owner, player, guest] = await tx
    .insert(schema.players)
    .values([
      { fullName: 'Jugador Demo Uno', nickname: 'Uno', preferredPosition: 'MIDFIELDER' },
      { fullName: 'Jugador Demo Dos', nickname: 'Dos', preferredPosition: 'GOALKEEPER' },
      { fullName: 'Invitado Demo' },
    ])
    .returning()
  if (!owner || !player || !guest) throw new Error('Demo players were not created')

  await tx.insert(schema.teamSettings).values({ teamId: team.id })
  await tx.insert(schema.teamMembers).values([
    { teamId: team.id, playerId: owner.id, role: 'OWNER' },
    { teamId: team.id, playerId: player.id, role: 'MEMBER' },
  ])

  const [account] = await tx
    .insert(schema.paymentAccounts)
    .values({
      teamId: team.id,
      playerId: owner.id,
      provider: 'YAPE',
      holderName: 'Jugador Demo Uno',
      phone: '900000000',
    })
    .returning()

  const startsAt = new Date(Date.now() + 7 * DAY_MS)
  const [match] = await tx
    .insert(schema.matches)
    .values({
      teamId: team.id,
      name: 'Pichanga demo',
      status: 'OPEN',
      startsAt,
      endsAt: new Date(startsAt.getTime() + 2 * HOUR_MS),
      venueName: 'Cancha demo',
      reservationCost: '180.00',
      pricePerPerson: '15.00',
      maxParticipants: 14,
      guestLimit: 2,
      organizerId: owner.id,
      paymentAccountId: account?.id,
    })
    .returning()
  if (!match) throw new Error('Demo match was not created')

  await tx.insert(schema.matchParticipants).values([
    { matchId: match.id, playerId: owner.id, status: 'CONFIRMED' },
    { matchId: match.id, playerId: player.id, status: 'CONFIRMED' },
    { matchId: match.id, playerId: guest.id, invitedById: player.id, status: 'CONFIRMED' },
  ])
  return true
}

async function addAdmin(tx: Transaction, email: string) {
  const [account] = await tx
    .select({ playerId: schema.players.id })
    .from(schema.players)
    .innerJoin(schema.users, eq(schema.players.userId, schema.users.id))
    .where(eq(schema.users.email, email.toLowerCase()))
  if (!account) throw new Error('That account does not exist yet. Sign in once and try again.')

  await tx
    .insert(schema.teamMembers)
    .values({ teamId: TEAM_ID, playerId: account.playerId, role: 'ADMIN' })
    .onConflictDoNothing()
}

try {
  const email = process.argv[2]
  const created = await database.transaction(async (tx) => {
    const isNew = await createDemoTeam(tx)
    if (email) await addAdmin(tx, email)
    return isNew
  })
  console.log(created ? 'Demo team created.' : 'Demo team already existed.')
  if (email) console.log('Account added to the demo team as ADMIN.')
  console.log(`Team id: ${TEAM_ID}`)
} finally {
  await database.$client.close()
}
