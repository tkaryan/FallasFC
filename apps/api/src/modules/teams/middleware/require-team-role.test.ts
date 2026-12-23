import type { Team, TeamRole } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { Hono } from 'hono'
import { handleError } from '../../../middleware/error-handler'
import {
  authorized,
  createTestApp,
  teamRepositoryWith,
  testIdentity,
} from '../../../testing/test-app'
import { createRequireAuth } from '../../auth'
import { createRequireTeamRole } from './require-team-role'

const team: Team = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Fallas FC',
  description: null,
  primaryColor: null,
  secondaryColor: null,
  whatsappUrl: null,
  role: 'MEMBER',
}

describe('GET /api/v1/teams/:teamId', () => {
  const app = createTestApp({ teamRepository: teamRepositoryWith(team) })

  test('returns the team to a member', async () => {
    const response = await app.request(`/api/v1/teams/${team.id}`, authorized)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(team)
  })

  test('requires a session', async () => {
    expect((await app.request(`/api/v1/teams/${team.id}`)).status).toBe(401)
  })

  test.each([
    ['a team the user does not belong to', '44444444-4444-4444-8444-444444444444'],
    ['a malformed id', 'not-a-uuid'],
  ])('answers 404 for %s', async (_, teamId) => {
    expect((await app.request(`/api/v1/teams/${teamId}`, authorized)).status).toBe(404)
  })
})

describe('requireTeamRole', () => {
  test.each<[TeamRole, number]>([
    ['MEMBER', 403],
    ['ADMIN', 200],
    ['OWNER', 200],
  ])('an ADMIN action answers a %s with %d', async (role, status) => {
    const requireAuth = createRequireAuth({ verify: () => Promise.resolve(testIdentity) })
    const requireTeamRole = createRequireTeamRole(teamRepositoryWith({ ...team, role }))
    const app = new Hono()
      .onError(handleError)
      .get('/:teamId', requireAuth, requireTeamRole('ADMIN'), (c) => c.text('ok'))
    expect((await app.request(`/${team.id}`, authorized)).status).toBe(status)
  })
})
