import type { Team, TeamRole } from '@fallas-fc/contracts'
import { createMiddleware } from 'hono/factory'
import { z } from 'zod'
import { ApiException } from '../../../shared/api-exception'
import type { AuthEnv } from '../../auth'
import type { TeamRepository } from '../repositories/team.repository'
import { hasRole } from '../services/team-role'

export interface TeamEnv {
  Variables: AuthEnv['Variables'] & { team: Team }
}

export type RequireTeamRole = ReturnType<typeof createRequireTeamRole>

/**
 * Authorizes the user in the team of the `:teamId` parameter and exposes `c.var.team`.
 * Must run after `requireAuth`.
 */
export function createRequireTeamRole(repository: Pick<TeamRepository, 'findForMember'>) {
  return (required: TeamRole) =>
    createMiddleware<TeamEnv>(async (c, next) => {
      const teamId = z.uuid().safeParse(c.req.param('teamId') ?? '')
      const team = teamId.success
        ? await repository.findForMember(teamId.data, c.var.identity.userId)
        : null

      // Same answer for a missing team and a foreign one, to avoid revealing which exist.
      if (!team) throw new ApiException(404, 'TEAM_NOT_FOUND', 'No encontramos este equipo.')
      if (!hasRole(team.role, required)) {
        throw new ApiException(403, 'FORBIDDEN', 'No tienes permiso para realizar esta acción.')
      }

      c.set('team', team)
      await next()
    })
}
