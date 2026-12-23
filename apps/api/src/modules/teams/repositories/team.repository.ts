import type {
  CreateTeam,
  Team,
  TeamSettings,
  UpdateTeam,
  UpdateTeamSettings,
} from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { and, asc, eq } from 'drizzle-orm'

const { players, teamMembers, teams, teamSettings } = schema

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
  update(teamId: string, changes: UpdateTeam): Promise<void>
  findSettings(teamId: string): Promise<TeamSettings | null>
  updateSettings(teamId: string, changes: UpdateTeamSettings): Promise<void>
}

export function createTeamRepository(database: Database): TeamRepository {
  const memberships = () =>
    database
      .select(teamColumns)
      .from(teamMembers)
      .innerJoin(teams, eq(teams.id, teamMembers.teamId))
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
