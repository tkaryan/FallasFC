import type { MatchStatus, MatchSummary, ParticipantStatus } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, asc, eq, gte, isNull, inArray, lte, ne, or, sql } from 'drizzle-orm'
import { notifyPlayers, type Notice } from '../../notifications'

const { invitations, matches, matchParticipants, paymentAccounts, players, teamMembers, teams } =
  schema

export interface MatchRecord {
  id: string
  teamId: string
  teamName: string
  name: string
  status: MatchStatus
  startsAt: Date
  endsAt: Date
  venueName: string
  venueUrl: string | null
  currency: string
  reservationCost: string
  pricePerPerson: string
  maxParticipants: number
  guestLimit: number
  waitlistEnabled: boolean
  paymentAccountId: string | null
}

export interface ParticipantRecord {
  id: string
  playerId: string
  name: string
  invitedById: string | null
  invitedByName: string | null
  /** False for guests that another player manages. */
  hasAccount: boolean
  status: ParticipantStatus
  joinedAt: Date
  /** Covered by a payment that nobody rejected. */
  hasPaid: boolean
}

export type MatchValues = Omit<MatchRecord, 'id' | 'teamId' | 'teamName' | 'currency'>
export type NewMatch = Omit<MatchValues, 'status'> & {
  teamId: string
  organizerId: string
  paymentValidationMode: 'MANUAL' | 'AI_ASSISTED'
}

/** A match locked for writing: nobody else can change its seats until the work ends. */
export interface LockedMatch {
  match: MatchRecord
  participants: ParticipantRecord[]
  update(changes: Partial<MatchValues>): Promise<void>
  /** Creates the participation, or reactivates a cancelled one at the end of the queue. */
  join(playerId: string, invitedById: string | null, status: ParticipantStatus): Promise<void>
  addGuest(fullName: string, invitedById: string, status: ParticipantStatus): Promise<void>
  linkGuest(participantId: string, playerId: string): Promise<void>
  setStatus(participantId: string, status: ParticipantStatus): Promise<void>
  notify(playerIds: string[], notice: Omit<Notice, 'matchId'>): Promise<void>
}

export interface InvitationRecord {
  participantId?: string | null
  matchId: string
  createdById: string
  inviterName: string
  inviterUserId: string | null
  expiresAt: Date
  revokedAt: Date | null
}

export interface MatchRepository {
  create(match: NewMatch): Promise<string>
  find(matchId: string): Promise<MatchRecord | null>
  participants(matchId: string): Promise<ParticipantRecord[]>
  listForTeam(teamId: string, includeDrafts: boolean): Promise<MatchSummary[]>
  /** Matches still to be played: those of the player's teams and those they signed up for. */
  listForPlayer(playerId: string, since: Date): Promise<MatchSummary[]>
  recipient(accountId: string): Promise<{
    provider: 'YAPE' | 'PLIN'
    holderName: string
    phone: string
  } | null>
  /** Returns `null` when the match does not exist. */
  locked<T>(matchId: string, work: (match: LockedMatch) => Promise<T>): Promise<T | null>
  createInvitation(invitation: {
    participantId?: string
    matchId: string
    createdById: string
    token: string
    expiresAt: Date
  }): Promise<void>
  findInvitation(token: string): Promise<InvitationRecord | null>
  /** Closes what already started and finishes what already ended, inviting players to vote. */
  closeDue(now: Date): Promise<void>
}

const matchColumns = {
  id: matches.id,
  teamId: matches.teamId,
  teamName: teams.name,
  name: matches.name,
  status: matches.status,
  startsAt: matches.startsAt,
  endsAt: matches.endsAt,
  venueName: matches.venueName,
  venueUrl: matches.venueUrl,
  currency: matches.currency,
  reservationCost: matches.reservationCost,
  pricePerPerson: matches.pricePerPerson,
  maxParticipants: matches.maxParticipants,
  guestLimit: matches.guestLimit,
  waitlistEnabled: matches.waitlistEnabled,
  paymentAccountId: matches.paymentAccountId,
}

const DAY_MS = 86_400_000

/** Statuses that hold a seat. */
export const SEATED: ParticipantStatus[] = ['CONFIRMED', 'ATTENDED', 'ABSENT']

export function createMatchRepository(database: Database): MatchRepository {
  type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]
  type Executor = Database | Transaction

  const selectMatch = (executor: Executor, matchId: string) =>
    executor
      .select(matchColumns)
      .from(matches)
      .innerJoin(teams, and(eq(teams.id, matches.teamId), isNull(teams.deletedAt)))
      .where(eq(matches.id, matchId))

  async function participantsOf(executor: Executor, matchId: string) {
    const rows = await executor
      .select({
        id: matchParticipants.id,
        playerId: matchParticipants.playerId,
        name: sql<string>`coalesce(${players.nickname}, ${players.fullName})`,
        invitedById: matchParticipants.invitedById,
        invitedByName: sql<string | null>`(
          select coalesce(inviter.nickname, inviter.full_name) from players as inviter
          where inviter.id = ${matchParticipants.invitedById}
        )`,
        userId: players.userId,
        status: matchParticipants.status,
        joinedAt: matchParticipants.joinedAt,
        hasPaid: sql<boolean>`exists (
          select 1 from payment_allocations as share
          join payments as payment on payment.id = share.payment_id
          where share.participant_id = ${matchParticipants.id}
            and payment.status in ('REVIEW', 'CONFIRMED')
        )`,
      })
      .from(matchParticipants)
      .innerJoin(players, eq(players.id, matchParticipants.playerId))
      .where(eq(matchParticipants.matchId, matchId))
      .orderBy(asc(matchParticipants.joinedAt), asc(matchParticipants.id))

    return rows.map(({ userId, ...row }) => ({ ...row, hasAccount: userId !== null }))
  }

  const summaries = () =>
    database
      .select({
        ...matchColumns,
        confirmedCount: sql<number>`(
          select count(*)::int from match_participants as seat
          where seat.match_id = ${matches.id}
            and seat.status in ('CONFIRMED', 'ATTENDED', 'ABSENT')
        )`,
      })
      .from(matches)
      .innerJoin(teams, and(eq(teams.id, matches.teamId), isNull(teams.deletedAt)))

  const toSummary = (row: MatchRecord & { confirmedCount: number }): MatchSummary => ({
    id: row.id,
    teamId: row.teamId,
    teamName: row.teamName,
    name: row.name,
    status: row.status,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    venueName: row.venueName,
    pricePerPerson: row.pricePerPerson,
    currency: row.currency,
    maxParticipants: row.maxParticipants,
    confirmedCount: row.confirmedCount,
  })

  return {
    async create(match) {
      const [created] = await database.insert(matches).values(match).returning({ id: matches.id })
      if (!created) throw new Error('The match was not created')
      return created.id
    },

    async find(matchId) {
      const [match] = await selectMatch(database, matchId)
      return match ?? null
    },

    participants: (matchId) => participantsOf(database, matchId),

    async listForTeam(teamId, includeDrafts) {
      const rows = await summaries()
        .where(
          and(eq(matches.teamId, teamId), includeDrafts ? undefined : ne(matches.status, 'DRAFT')),
        )
        .orderBy(sql`${matches.startsAt} desc`)
        .limit(50)
      return rows.map(toSummary)
    },

    async listForPlayer(playerId, since) {
      const myTeams = database
        .select({ id: teamMembers.teamId })
        .from(teamMembers)
        .where(eq(teamMembers.playerId, playerId))
      const myMatches = database
        .select({ id: matchParticipants.matchId })
        .from(matchParticipants)
        .where(
          and(eq(matchParticipants.playerId, playerId), ne(matchParticipants.status, 'CANCELLED')),
        )
      const rows = await summaries()
        .where(
          and(
            gte(matches.endsAt, since),
            ne(matches.status, 'DRAFT'),
            or(inArray(matches.teamId, myTeams), inArray(matches.id, myMatches)),
          ),
        )
        .orderBy(asc(matches.startsAt))
        .limit(50)
      return rows.map(toSummary)
    },

    async recipient(accountId) {
      const [account] = await database
        .select({
          provider: paymentAccounts.provider,
          holderName: paymentAccounts.holderName,
          phone: paymentAccounts.phone,
        })
        .from(paymentAccounts)
        .where(eq(paymentAccounts.id, accountId))
      return account ?? null
    },

    locked: (matchId, work) =>
      database.transaction(async (tx) => {
        // Lock first: everything read afterwards reflects the previous writer.
        const [lock] = await tx
          .select({ id: matches.id })
          .from(matches)
          .where(eq(matches.id, matchId))
          .for('update')
        if (!lock) return null

        const [match] = await selectMatch(tx, matchId)
        if (!match) return null
        const participants = await participantsOf(tx, matchId)
        const reload = async () => {
          participants.splice(0, participants.length, ...(await participantsOf(tx, matchId)))
        }

        async function join(
          playerId: string,
          invitedById: string | null,
          status: ParticipantStatus,
        ) {
          const values = {
            invitedById,
            status,
            joinedAt: new Date(),
            cancelledAt: null,
            lineupX: null,
            lineupY: null,
          }
          await tx
            .insert(matchParticipants)
            .values({ matchId, playerId, ...values })
            .onConflictDoUpdate({
              target: [matchParticipants.matchId, matchParticipants.playerId],
              set: { ...values, updatedAt: new Date() },
            })
          await reload()
        }

        return work({
          match,
          participants,
          join,
          notify: (playerIds, notice) => notifyPlayers(tx, playerIds, { ...notice, matchId }),
          async addGuest(fullName, invitedById, status) {
            const [guest] = await tx.insert(players).values({ fullName }).returning({
              id: players.id,
            })
            if (!guest) throw new Error('The guest was not created')
            await join(guest.id, invitedById, status)
          },
          async update(changes) {
            await tx.update(matches).set(changes).where(eq(matches.id, matchId))
            Object.assign(match, changes)
          },
          async linkGuest(participantId, playerId) {
            await tx
              .update(matchParticipants)
              .set({ playerId })
              .where(
                and(
                  eq(matchParticipants.matchId, matchId),
                  eq(matchParticipants.id, participantId),
                ),
              )
            await reload()
          },
          async setStatus(participantId, status) {
            await tx
              .update(matchParticipants)
              .set({ status, cancelledAt: status === 'CANCELLED' ? new Date() : null })
              .where(eq(matchParticipants.id, participantId))
            await reload()
          },
        })
      }),

    async closeDue(now) {
      await database
        .update(matches)
        .set({ status: 'CLOSED' })
        .where(and(inArray(matches.status, ['OPEN', 'FULL']), lte(matches.startsAt, now)))

      await database.transaction(async (tx) => {
        const finished = await tx
          .update(matches)
          .set({ status: 'FINISHED' })
          .where(and(eq(matches.status, 'CLOSED'), lte(matches.endsAt, now)))
          .returning({ id: matches.id, name: matches.name, endsAt: matches.endsAt })
        for (const match of finished) {
          // After a long stop, nobody wants notices about old matches.
          if (now.getTime() - match.endsAt.getTime() > DAY_MS) continue
          const seats = await tx
            .select({ playerId: matchParticipants.playerId })
            .from(matchParticipants)
            .innerJoin(matches, eq(matches.id, matchParticipants.matchId))
            .innerJoin(teams, and(eq(teams.id, matches.teamId), isNull(teams.deletedAt)))
            .where(
              and(
                eq(matchParticipants.matchId, match.id),
                inArray(matchParticipants.status, ['CONFIRMED', 'ATTENDED']),
              ),
            )
          await notifyPlayers(
            tx,
            seats.map((seat) => seat.playerId),
            {
              type: 'MVP_VOTING',
              title: '🏆 Vota al MVP',
              body: `Terminó ${match.name}. Anota tus goles y elige al mejor.`,
              matchId: match.id,
            },
          )
        }
      })
    },

    async createInvitation(invitation) {
      await database.insert(invitations).values(invitation)
    },

    async findInvitation(token) {
      const [invitation] = await database
        .select({
          participantId: invitations.participantId,
          matchId: invitations.matchId,
          createdById: invitations.createdById,
          inviterName: sql<string>`coalesce(${players.nickname}, ${players.fullName})`,
          inviterUserId: players.userId,
          expiresAt: invitations.expiresAt,
          revokedAt: invitations.revokedAt,
        })
        .from(invitations)
        .innerJoin(players, eq(players.id, invitations.createdById))
        .where(eq(invitations.token, token))
      return invitation ?? null
    },
  }
}
