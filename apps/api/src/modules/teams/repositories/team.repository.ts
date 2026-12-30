import type {
  CreateTeam,
  Team,
  TeamSettings,
  UpdateTeam,
  UpdateTeamSettings,
} from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, asc, eq, isNull, ne, gt } from 'drizzle-orm'

const { players, teamMembers, teams, teamSettings, teamInvitations } = schema

const teamColumns = {
  id: teams.id,
  name: teams.name,
  description: teams.description,
  primaryColor: teams.primaryColor,
  secondaryColor: teams.secondaryColor,
  whatsappUrl: teams.whatsappUrl,
  role: teamMembers.role,
}

export interface TeamRepository {
  /** Returns the team only if the user is one of its members. */
  findForMember(teamId: string, userId: string): Promise<Team | null>
  listForMember(userId: string): Promise<Team[]>
  /** Creates the team, its settings and its owner together. Returns the new id. */
  create(ownerPlayerId: string, team: CreateTeam): Promise<string>
  transfer(teamId: string, ownerId: string, memberId: string): Promise<boolean>
  remove(teamId: string, ownerId: string): Promise<boolean>
  invite(teamId: string, issuerId: string): Promise<string>
  accept(token: string, playerId: string): Promise<string | null>
  update(teamId: string, changes: UpdateTeam): Promise<void>
  findSettings(teamId: string): Promise<TeamSettings | null>
  updateSettings(teamId: string, changes: UpdateTeamSettings): Promise<void>
}

export function createTeamRepository(database: Database): TeamRepository {
  const memberships = () =>
    database
      .select(teamColumns)
      .from(teamMembers)
      .innerJoin(teams, and(eq(teams.id, teamMembers.teamId), isNull(teams.deletedAt)))
      .innerJoin(players, eq(players.id, teamMembers.playerId))

  return {
    async findForMember(teamId, userId) {
      const [team] = await memberships().where(
        and(eq(teamMembers.teamId, teamId), eq(players.userId, userId)),
      )
      return team ?? null
    },

    listForMember: (userId) =>
      memberships().where(eq(players.userId, userId)).orderBy(asc(teams.name)),

    create: (ownerPlayerId, values) =>
      database.transaction(async (tx) => {
        const [team] = await tx.insert(teams).values(values).returning({ id: teams.id })
        if (!team) throw new Error('The team was not created')
        await tx.insert(teamSettings).values({ teamId: team.id })
        await tx
          .insert(teamMembers)
          .values({ teamId: team.id, playerId: ownerPlayerId, role: 'OWNER' })
        return team.id
      }),

    transfer: (teamId, ownerId, memberId) =>
      database.transaction(async (tx) => {
        const members = await tx
          .select()
          .from(teamMembers)
          .where(eq(teamMembers.teamId, teamId))
          .orderBy(asc(teamMembers.id))
          .for('update')
        const owner = members.find((m) => m.playerId === ownerId && m.role === 'OWNER')
        const target = members.find((m) => m.id === memberId && m.role !== 'OWNER')
        if (!owner || !target) return false
        await tx.update(teamMembers).set({ role: 'ADMIN' }).where(eq(teamMembers.id, owner.id))
        await tx.update(teamMembers).set({ role: 'OWNER' }).where(eq(teamMembers.id, target.id))
        return true
      }),
    remove: (teamId, ownerId) =>
      database.transaction(async (tx) => {
        const [owner] = await tx
          .select()
          .from(teamMembers)
          .where(
            and(
              eq(teamMembers.teamId, teamId),
              eq(teamMembers.playerId, ownerId),
              eq(teamMembers.role, 'OWNER'),
            ),
          )
          .for('update')
        if (!owner) return false
        await tx.update(teams).set({ deletedAt: new Date() }).where(eq(teams.id, teamId))
        await tx.delete(teamMembers).where(eq(teamMembers.teamId, teamId))
        return true
      }),
    async invite(teamId, issuerId) {
      const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
      await database
        .insert(teamInvitations)
        .values({ teamId, issuerId, token, expiresAt: new Date(Date.now() + 7 * 86400000) })
      return token
    },
    accept: (token, playerId) =>
      database.transaction(async (tx) => {
        const [link] = await tx
          .select()
          .from(teamInvitations)
          .where(and(eq(teamInvitations.token, token), gt(teamInvitations.expiresAt, new Date())))
          .for('update')
        if (!link || (link.acceptedById && link.acceptedById !== playerId)) return null
        const [issuer] = await tx
          .select({ id: teamMembers.id })
          .from(teamMembers)
          .where(
            and(
              eq(teamMembers.teamId, link.teamId),
              eq(teamMembers.playerId, link.issuerId),
              ne(teamMembers.role, 'MEMBER'),
            ),
          )
          .for('share')
        if (!issuer) return null
        const [already] = await tx
          .select({ id: teamMembers.id })
          .from(teamMembers)
          .where(and(eq(teamMembers.teamId, link.teamId), eq(teamMembers.playerId, playerId)))
        if (already) return link.teamId
        // Spent, and whoever used it is no longer in the team.
        if (link.acceptedById) return null
        await tx.insert(teamMembers).values({ teamId: link.teamId, playerId }).onConflictDoNothing()
        await tx
          .update(teamInvitations)
          .set({ acceptedById: playerId })
          .where(eq(teamInvitations.token, token))
        return link.teamId
      }),
    async update(teamId, changes) {
      await database.update(teams).set(changes).where(eq(teams.id, teamId))
    },

    async findSettings(teamId) {
      const [settings] = await database
        .select({
          defaultGuestLimit: teamSettings.defaultGuestLimit,
          paymentMethods: teamSettings.paymentMethods,
          paymentValidationMode: teamSettings.paymentValidationMode,
        })
        .from(teamSettings)
        .where(eq(teamSettings.teamId, teamId))
      return settings ?? null
    },

    async updateSettings(teamId, changes) {
      await database.update(teamSettings).set(changes).where(eq(teamSettings.teamId, teamId))
    },
  }
}
