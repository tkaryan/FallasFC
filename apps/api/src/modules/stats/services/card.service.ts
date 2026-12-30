import { playerSkillSchema, type PlayerCard, type RateSkill } from '@fallas-fc/contracts'
import { ApiException } from '../../../shared/api-exception'
import type { CardRepository } from '../repositories/card.repository'
import type { StatsRepository } from '../repositories/stats.repository'
import { mvpWinners, totals, type StatsViewer } from './stats.service'

export interface CardService {
  /** Visible to the player and to whoever shares a team with them. */
  get(playerId: string, viewer: StatsViewer): Promise<PlayerCard>
  /** Rates a teammate, or oneself. Rating again replaces the score. */
  rate(playerId: string, viewer: StatsViewer, rating: RateSkill): Promise<void>
}

export interface CardServiceDependencies {
  cards: CardRepository
  stats: Pick<StatsRepository, 'appearances'>
  now?: () => Date
}

const mean = (values: number[]) =>
  values.length === 0
    ? null
    : Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10

export function createCardService({
  cards,
  stats,
  now = () => new Date(),
}: CardServiceDependencies): CardService {
  async function access(playerId: string, viewer: StatsViewer) {
    const isSelf = playerId === viewer.playerId
    const [player, teamIds] = await Promise.all([
      cards.findPlayer(playerId),
      isSelf ? null : cards.sharedTeams(playerId, viewer.playerId),
    ])
    if (!player || teamIds?.length === 0) {
      throw new ApiException(404, 'PLAYER_NOT_FOUND', 'No encontramos a este jugador.')
    }
    return { player, isSelf, teamIds }
  }

  return {
    async get(playerId, viewer) {
      const { player, isSelf, teamIds } = await access(playerId, viewer)
      const at = now()
      const [appearances, ratings] = await Promise.all([
        stats.appearances({ playerId }, at),
        cards.ratings(playerId),
      ])
      // What happened in a team that the viewer is not part of stays there.
      const visible = teamIds ? appearances.filter((a) => teamIds.includes(a.teamId)) : appearances
      const own = visible.filter((a) => a.playerId === playerId)

      const skills = playerSkillSchema.options.map((skill) => {
        const scores = ratings.filter((rating) => rating.skill === skill)
        const own = scores.find((rating) => rating.raterId === playerId)?.score ?? null
        const peers = scores.filter((rating) => rating.raterId !== playerId)
        return {
          skill,
          own,
          average: mean(peers.map((rating) => rating.score)),
          raters: peers.length,
          agreeing: peers.filter((rating) => rating.score === own).length,
          mine: scores.find((rating) => rating.raterId === viewer.playerId)?.score ?? null,
        }
      })

      return {
        playerId,
        ...player,
        isSelf,
        ...totals(own, mvpWinners(visible, at)),
        overall: mean(skills.map((s) => s.average ?? s.own).filter((value) => value !== null)),
        skills,
      }
    },

    async rate(playerId, viewer, rating) {
      await access(playerId, viewer)
      await cards.rate(playerId, viewer.playerId, rating)
    },
  }
}
