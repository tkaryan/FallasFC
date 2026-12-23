import type { TeamMember, TeamRole } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, asc, eq, ne } from 'drizzle-orm'

const { paymentAccounts, players, teamMembers, users } = schema

const memberColumns = {
  id: teamMembers.id,
  playerId: teamMembers.playerId,
  fullName: players.fullName,
  nickname: players.nickname,
  preferredPosition: players.preferredPosition,
  role: teamMembers.role,
  email: users.email,
}

export interface MemberRepository {
  list(teamId: string): Promise<TeamMember[]>
  find(teamId: string, memberId: string): Promise<TeamMember | null>
  findPlayerIdByEmail(email: string): Promise<string | null>
  /** Returns `null` when the player already belongs to the team. */
  add(teamId: string, playerId: string): Promise<string | null>
  /** Never changes the owner. Losing the administrator role disables their accounts. */
  setRole(teamId: string, member: TeamMember, role: 'ADMIN' | 'MEMBER'): Promise<boolean>
  /** Removes the member only if their role is still the one that was authorized. */
  remove(teamId: string, member: TeamMember, expectedRole: TeamRole): Promise<boolean>
}

export function createMemberRepository(database: Database): MemberRepository {
  type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]

  const members = () =>
    database
      .select(memberColumns)
      .from(teamMembers)
      .innerJoin(players, eq(players.id, teamMembers.playerId))
      .leftJoin(users, eq(users.id, players.userId))

  const disableAccounts = (tx: Transaction, teamId: string, playerId: string) =>
    tx
      .update(paymentAccounts)
      .set({ isActive: false })
      .where(and(eq(paymentAccounts.teamId, teamId), eq(paymentAccounts.playerId, playerId)))

  return {
    list: (teamId) =>
      members().where(eq(teamMembers.teamId, teamId)).orderBy(asc(players.fullName)),

    async find(teamId, memberId) {
      const [member] = await members().where(
        and(eq(teamMembers.teamId, teamId), eq(teamMembers.id, memberId)),
      )
      return member ?? null
    },

    async findPlayerIdByEmail(email) {
      const [player] = await database
        .select({ id: players.id })
        .from(players)
        .innerJoin(users, eq(users.id, players.userId))
        .where(eq(users.email, email))
        .limit(1)
      return player?.id ?? null
    },

    async add(teamId, playerId) {
      const [member] = await database
        .insert(teamMembers)
        .values({ teamId, playerId })
        .onConflictDoNothing()
        .returning({ id: teamMembers.id })
      return member?.id ?? null
    },

    setRole: (teamId, member, role) =>
      database.transaction(async (tx) => {
        const changed = await tx
          .update(teamMembers)
          .set({ role })
          .where(and(eq(teamMembers.id, member.id), ne(teamMembers.role, 'OWNER')))
          .returning({ id: teamMembers.id })
        if (changed.length > 0 && role === 'MEMBER') {
          await disableAccounts(tx, teamId, member.playerId)
        }
        return changed.length > 0
      }),

    remove: (teamId, member, expectedRole) =>
      database.transaction(async (tx) => {
        const removed = await tx
          .delete(teamMembers)
          .where(and(eq(teamMembers.id, member.id), eq(teamMembers.role, expectedRole)))
          .returning({ id: teamMembers.id })
        if (removed.length > 0) await disableAccounts(tx, teamId, member.playerId)
        return removed.length > 0
      }),
  }
}
