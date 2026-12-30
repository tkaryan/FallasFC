import type { Team, TeamRole } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { authorized, createTestApp, teamRepositoryWith } from '../../../testing/test-app'

const TEAM_ID = '33333333-3333-4333-8333-333333333333'
const ID = '44444444-4444-4444-8444-444444444444'

const appAs = (role: TeamRole) => {
  const team: Team = {
    id: TEAM_ID,
    name: 'Fallas FC',
    description: null,
    primaryColor: null,
    secondaryColor: null,
    whatsappUrl: null,
    role,
  }
  return createTestApp({ teamRepository: teamRepositoryWith(team) })
}

describe('team permissions', () => {
  // A request that passes authorization reaches the unused fakes and answers 500.
  test.each([
    ['POST', '/invitations', 'ADMIN'],
    ['DELETE', '', 'OWNER'],
    ['POST', '/members/' + ID + '/ownership', 'OWNER'],
    ['PATCH', '', 'ADMIN'],
    ['GET', '/settings', 'ADMIN'],
    ['PATCH', '/settings', 'ADMIN'],
    ['POST', '/members', 'ADMIN'],
    ['PATCH', `/members/${ID}`, 'OWNER'],
    ['GET', '/payment-accounts', 'ADMIN'],
    ['POST', '/payment-accounts', 'ADMIN'],
    ['DELETE', `/payment-accounts/${ID}`, 'ADMIN'],
  ] as const)('%s %s requires %s', async (method, path, required) => {
    const roles: TeamRole[] = ['MEMBER', 'ADMIN', 'OWNER']
    for (const role of roles.slice(0, roles.indexOf(required))) {
      const response = await appAs(role).request(`/api/v1/teams/${TEAM_ID}${path}`, {
        method,
        headers: { ...authorized.headers, 'Content-Type': 'application/json' },
        ...(method === 'GET' || method === 'DELETE' ? {} : { body: '{}' }),
      })
      expect(response.status).toBe(403)
    }
  })

  test('rejects a role change to owner', async () => {
    const response = await appAs('OWNER').request(`/api/v1/teams/${TEAM_ID}/members/${ID}`, {
      method: 'PATCH',
      headers: { ...authorized.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'OWNER' }),
    })
    expect(response.status).toBe(400)
  })
})
