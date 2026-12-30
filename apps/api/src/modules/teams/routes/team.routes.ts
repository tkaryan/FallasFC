import {
  addMemberSchema,
  invitationTokenSchema,
  createPaymentAccountSchema,
  createTeamSchema,
  updateMemberRoleSchema,
  updateTeamSchema,
  updateTeamSettingsSchema,
  type Team,
} from '@fallas-fc/contracts'
import { Hono } from 'hono'
import { ApiException } from '../../../shared/api-exception'
import { parseId } from '../../../shared/parse-id'
import { validateJson } from '../../../shared/validate-json'
import type { AuthIdentity, RequireAuth } from '../../auth'
import type { ProfileService } from '../../players'
import type { RequireTeamRole } from '../middleware/require-team-role'
import type { PaymentAccountRepository } from '../repositories/payment-account.repository'
import type { TeamRepository } from '../repositories/team.repository'
import type { MemberService } from '../services/member.service'

export interface TeamRouteDependencies {
  requireAuth: RequireAuth
  requireTeamRole: RequireTeamRole
  profileService: ProfileService
  teamRepository: TeamRepository
  memberService: MemberService
  paymentAccountRepository: PaymentAccountRepository
}

const notFound = (code: string, message: string) => new ApiException(404, code, message)

export function createTeamRoutes({
  requireAuth,
  requireTeamRole,
  profileService,
  teamRepository,
  memberService,
  paymentAccountRepository,
}: TeamRouteDependencies) {
  const playerIdOf = async (identity: AuthIdentity) => (await profileService.get(identity)).playerId

  const actorOf = async (identity: AuthIdentity, team: Team) => ({
    playerId: await playerIdOf(identity),
    role: team.role,
  })

  async function settingsOf(teamId: string) {
    const settings = await teamRepository.findSettings(teamId)
    if (!settings) throw new Error('The team has no settings')
    return settings
  }

  return new Hono()
    .get('/', requireAuth, async (c) =>
      c.json(await teamRepository.listForMember(c.var.identity.userId)),
    )
    .post('/', requireAuth, validateJson(createTeamSchema), async (c) => {
      const ownerId = await playerIdOf(c.var.identity)
      const teamId = await teamRepository.create(ownerId, c.req.valid('json'))
      const team = await teamRepository.findForMember(teamId, c.var.identity.userId)
      if (!team) throw new Error('The new team cannot be read')
      return c.json(team, 201)
    })
    .post('/accept-invitation', requireAuth, validateJson(invitationTokenSchema), async (c) => {
      const id = await teamRepository.accept(
        c.req.valid('json').token,
        await playerIdOf(c.var.identity),
      )
      if (!id) throw notFound('INVALID_LINK', 'Este enlace ya no está disponible.')
      return c.json({ id })
    })
    .post('/:teamId/invitations', requireAuth, requireTeamRole('ADMIN'), async (c) =>
      c.json(
        { token: await teamRepository.invite(c.var.team.id, await playerIdOf(c.var.identity)) },
        201,
      ),
    )
    .post(
      '/:teamId/members/:memberId/ownership',
      requireAuth,
      requireTeamRole('OWNER'),
      async (c) => {
        if (
          !(await teamRepository.transfer(
            c.var.team.id,
            await playerIdOf(c.var.identity),
            parseId(c.req.param('memberId')),
          ))
        )
          throw notFound('MEMBER_NOT_FOUND', 'No se pudo transferir la propiedad.')
        return c.body(null, 204)
      },
    )
    .delete('/:teamId', requireAuth, requireTeamRole('OWNER'), async (c) => {
      if (!(await teamRepository.remove(c.var.team.id, await playerIdOf(c.var.identity))))
        throw notFound('TEAM_NOT_FOUND', 'Equipo no disponible.')
      return c.body(null, 204)
    })
    .get('/:teamId', requireAuth, requireTeamRole('MEMBER'), (c) => c.json(c.var.team))
    .patch(
      '/:teamId',
      requireAuth,
      requireTeamRole('ADMIN'),
      validateJson(updateTeamSchema),
      async (c) => {
        const changes = c.req.valid('json')
        if (Object.keys(changes).length > 0) await teamRepository.update(c.var.team.id, changes)
        const team = await teamRepository.findForMember(c.var.team.id, c.var.identity.userId)
        return c.json(team ?? c.var.team)
      },
    )
    .get('/:teamId/settings', requireAuth, requireTeamRole('ADMIN'), async (c) =>
      c.json(await settingsOf(c.var.team.id)),
    )
    .patch(
      '/:teamId/settings',
      requireAuth,
      requireTeamRole('ADMIN'),
      validateJson(updateTeamSettingsSchema),
      async (c) => {
        const changes = c.req.valid('json')
        if (Object.keys(changes).length > 0) {
          await teamRepository.updateSettings(c.var.team.id, changes)
        }
        return c.json(await settingsOf(c.var.team.id))
      },
    )
    .get('/:teamId/members', requireAuth, requireTeamRole('MEMBER'), async (c) => {
      const actor = await actorOf(c.var.identity, c.var.team)
      return c.json(await memberService.list(c.var.team.id, actor))
    })
    .post(
      '/:teamId/members',
      requireAuth,
      requireTeamRole('ADMIN'),
      validateJson(addMemberSchema),
      async (c) => c.json(await memberService.add(c.var.team.id, c.req.valid('json').email), 201),
    )
    .patch(
      '/:teamId/members/:memberId',
      requireAuth,
      requireTeamRole('OWNER'),
      validateJson(updateMemberRoleSchema),
      async (c) => {
        const memberId = parseId(c.req.param('memberId'))
        const { role } = c.req.valid('json')
        return c.json(await memberService.setRole(c.var.team.id, memberId, role))
      },
    )
    .delete('/:teamId/members/:memberId', requireAuth, requireTeamRole('MEMBER'), async (c) => {
      const memberId = parseId(c.req.param('memberId'))
      const actor = await actorOf(c.var.identity, c.var.team)
      await memberService.remove(c.var.team.id, memberId, actor)
      return c.body(null, 204)
    })
    .get('/:teamId/payment-accounts', requireAuth, requireTeamRole('ADMIN'), async (c) =>
      c.json(await paymentAccountRepository.listActive(c.var.team.id)),
    )
    .post(
      '/:teamId/payment-accounts',
      requireAuth,
      requireTeamRole('ADMIN'),
      validateJson(createPaymentAccountSchema),
      async (c) => {
        // The account is personal: it always belongs to the administrator who adds it.
        const playerId = await playerIdOf(c.var.identity)
        const account = c.req.valid('json')
        return c.json(await paymentAccountRepository.create(c.var.team.id, playerId, account), 201)
      },
    )
    .delete(
      '/:teamId/payment-accounts/:accountId',
      requireAuth,
      requireTeamRole('ADMIN'),
      async (c) => {
        const accountId = parseId(c.req.param('accountId'))
        if (!(await paymentAccountRepository.deactivate(c.var.team.id, accountId))) {
          throw notFound('ACCOUNT_NOT_FOUND', 'No encontramos esta cuenta.')
        }
        return c.body(null, 204)
      },
    )
}
