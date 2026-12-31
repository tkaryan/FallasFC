import {
  addGuestSchema,
  attendanceSchema,
  createMatchSchema,
  invitationTokenSchema,
  saveLineupSchema,
  updateMatchSchema,
} from '@fallas-fc/contracts'
import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { parseId } from '../../../shared/parse-id'
import { validateJson } from '../../../shared/validate-json'
import type { AuthEnv, RequireAuth } from '../../auth'
import type { ProfileService } from '../../players'
import type { RequireTeamRole } from '../../teams'
import type { LineupService } from '../services/lineup.service'
import type { MatchService, Viewer } from '../services/match.service'

export interface MatchRouteDependencies {
  requireAuth: RequireAuth
  requireTeamRole: RequireTeamRole
  profileService: ProfileService
  matchService: MatchService
  lineupService: LineupService
}

export function createMatchRoutes({
  requireAuth,
  requireTeamRole,
  profileService,
  matchService,
  lineupService,
}: MatchRouteDependencies) {
  /** Always used after `requireAuth`. */
  const viewer = createMiddleware<AuthEnv & { Variables: { viewer: Viewer } }>(async (c, next) => {
    const { playerId } = await profileService.get(c.var.identity)
    c.set('viewer', { userId: c.var.identity.userId, playerId })
    await next()
  })
  const matchId = (c: { req: { param: (name: 'matchId') => string | undefined } }) =>
    parseId(c.req.param('matchId'))

  const teamMatches = new Hono()
    .get('/:teamId/matches', requireAuth, requireTeamRole('MEMBER'), async (c) =>
      c.json(await matchService.listForTeam(c.var.team.id, c.var.team.role)),
    )
    .post(
      '/:teamId/matches',
      requireAuth,
      requireTeamRole('ADMIN'),
      viewer,
      validateJson(createMatchSchema),
      async (c) =>
        c.json(await matchService.create(c.var.team.id, c.var.viewer, c.req.valid('json')), 201),
    )

  const matches = new Hono()
    .get('/:matchId', requireAuth, viewer, async (c) =>
      c.json(await matchService.get(matchId(c), c.var.viewer)),
    )
    .patch('/:matchId', requireAuth, viewer, validateJson(updateMatchSchema), async (c) =>
      c.json(await matchService.update(matchId(c), c.var.viewer, c.req.valid('json'))),
    )
    .get('/:matchId/participants', requireAuth, viewer, async (c) =>
      c.json(await matchService.participants(matchId(c), c.var.viewer)),
    )
    .get('/:matchId/lineup', requireAuth, viewer, async (c) =>
      c.json(await lineupService.get(matchId(c), c.var.viewer)),
    )
    .put('/:matchId/lineup', requireAuth, viewer, validateJson(saveLineupSchema), async (c) => {
      await lineupService.save(matchId(c), c.var.viewer, c.req.valid('json'))
      return c.body(null, 204)
    })
    .patch(
      '/:matchId/participants/:participantId/attendance',
      requireAuth,
      viewer,
      validateJson(attendanceSchema),
      async (c) => {
        await matchService.markAttendance(
          matchId(c),
          parseId(c.req.param('participantId')),
          c.var.viewer,
          c.req.valid('json').status,
        )
        return c.body(null, 204)
      },
    )
    .post('/:matchId/participants/:participantId/invite', requireAuth, viewer, async (c) =>
      c.json(
        await matchService.invite(matchId(c), c.var.viewer, parseId(c.req.param('participantId'))),
        201,
      ),
    )
    .delete('/:matchId/participants/:participantId', requireAuth, viewer, async (c) => {
      const participantId = parseId(c.req.param('participantId'))
      await matchService.removeParticipant(matchId(c), participantId, c.var.viewer)
      return c.body(null, 204)
    })
    .post('/:matchId/join', requireAuth, viewer, async (c) =>
      c.json(await matchService.join(matchId(c), c.var.viewer)),
    )
    .post('/:matchId/leave', requireAuth, viewer, async (c) =>
      c.json(await matchService.leave(matchId(c), c.var.viewer)),
    )
    .post('/:matchId/guests', requireAuth, viewer, validateJson(addGuestSchema), async (c) => {
      const { fullName } = c.req.valid('json')
      return c.json(await matchService.addGuest(matchId(c), c.var.viewer, fullName), 201)
    })
    .post('/:matchId/invitations', requireAuth, viewer, async (c) =>
      c.json(await matchService.invite(matchId(c), c.var.viewer), 201),
    )

  const myMatches = new Hono().get('/', requireAuth, viewer, async (c) =>
    c.json(await matchService.listForPlayer(c.var.viewer)),
  )

  const invitations = new Hono()
    .post('/preview', requireAuth, validateJson(invitationTokenSchema), async (c) =>
      c.json(await matchService.previewInvitation(c.req.valid('json').token)),
    )
    .post('/accept', requireAuth, viewer, validateJson(invitationTokenSchema), async (c) =>
      c.json(await matchService.acceptInvitation(c.req.valid('json').token, c.var.viewer)),
    )

  return { teamMatches, matches, myMatches, invitations }
}
