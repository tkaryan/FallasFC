import { mvpVoteSchema, rateSkillSchema, recordStatsSchema } from '@fallas-fc/contracts'
import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { parseId } from '../../../shared/parse-id'
import { validateJson } from '../../../shared/validate-json'
import type { AuthEnv, RequireAuth } from '../../auth'
import type { ProfileService } from '../../players'
import type { RequireTeamRole } from '../../teams'
import type { CardService } from '../services/card.service'
import type { StatsService, StatsViewer } from '../services/stats.service'

export function createStatsRoutes(
  requireAuth: RequireAuth,
  requireTeamRole: RequireTeamRole,
  profileService: ProfileService,
  statsService: StatsService,
  cardService: CardService,
) {
  /** Always used after `requireAuth`. */
  const viewer = createMiddleware<AuthEnv & { Variables: { viewer: StatsViewer } }>(
    async (c, next) => {
      const { playerId } = await profileService.get(c.var.identity)
      c.set('viewer', { userId: c.var.identity.userId, playerId })
      await next()
    },
  )

  const matchStats = new Hono()
    .get('/:matchId/stats', requireAuth, viewer, async (c) =>
      c.json(await statsService.match(parseId(c.req.param('matchId')), c.var.viewer)),
    )
    .put(
      '/:matchId/stats/:participantId',
      requireAuth,
      viewer,
      validateJson(recordStatsSchema),
      async (c) => {
        await statsService.record(
          parseId(c.req.param('matchId')),
          parseId(c.req.param('participantId')),
          c.var.viewer,
          c.req.valid('json'),
        )
        return c.body(null, 204)
      },
    )
    .put('/:matchId/mvp-vote', requireAuth, viewer, validateJson(mvpVoteSchema), async (c) => {
      await statsService.vote(
        parseId(c.req.param('matchId')),
        c.var.viewer,
        c.req.valid('json').participantId,
      )
      return c.body(null, 204)
    })

  const teamRanking = new Hono().get(
    '/:teamId/ranking',
    requireAuth,
    requireTeamRole('MEMBER'),
    viewer,
    async (c) => c.json(await statsService.ranking(c.var.team.id, c.var.viewer)),
  )

  const myStats = new Hono().get('/', requireAuth, viewer, async (c) =>
    c.json(await statsService.player(c.var.viewer)),
  )

  const playerCards = new Hono()
    .get('/:playerId/card', requireAuth, viewer, async (c) =>
      c.json(await cardService.get(parseId(c.req.param('playerId')), c.var.viewer)),
    )
    .put('/:playerId/skills', requireAuth, viewer, validateJson(rateSkillSchema), async (c) => {
      await cardService.rate(parseId(c.req.param('playerId')), c.var.viewer, c.req.valid('json'))
      return c.body(null, 204)
    })

  return { playerCards, matchStats, teamRanking, myStats }
}
