import { defaultPitchSize, type Lineup, type SaveLineup } from '@fallas-fc/contracts'
import { ApiException } from '../../../shared/api-exception'
import type { LineupRepository } from '../repositories/lineup.repository'
import type { MatchService, Viewer } from './match.service'

export interface LineupService {
  get(matchId: string, viewer: Viewer): Promise<Lineup>
  save(matchId: string, viewer: Viewer, lineup: SaveLineup): Promise<void>
}

export interface LineupServiceDependencies {
  lineups: LineupRepository
  /** Decides who can see the match. */
  matches: Pick<MatchService, 'get'>
}

export function createLineupService({
  lineups,
  matches,
}: LineupServiceDependencies): LineupService {
  return {
    async get(matchId, viewer) {
      const match = await matches.get(matchId, viewer)
      const { pitchSize, players } = await lineups.find(matchId)
      return {
        canEdit: match.viewer.canManage && match.status !== 'CANCELLED',
        pitchSize: pitchSize ?? defaultPitchSize(match.maxParticipants),
        players,
      }
    },

    async save(matchId, viewer, lineup) {
      const match = await matches.get(matchId, viewer)
      if (!match.viewer.canManage) {
        throw new ApiException(403, 'FORBIDDEN', 'Solo un administrador arma la formación.')
      }
      if (match.status === 'CANCELLED') {
        throw new ApiException(409, 'MATCH_OVER', 'Este partido se canceló.')
      }
      await lineups.save(matchId, lineup)
    },
  }
}
