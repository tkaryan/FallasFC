import { teamRoleSchema } from '@fallas-fc/contracts'
import { expect, test } from 'bun:test'
import { hasRole } from './team-role'

test('each role includes the permissions of the ones below it', () => {
  const allowed = (required: 'OWNER' | 'ADMIN' | 'MEMBER') =>
    teamRoleSchema.options.filter((role) => hasRole(role, required))
  expect(allowed('OWNER')).toEqual(['OWNER'])
  expect(allowed('ADMIN')).toEqual(['OWNER', 'ADMIN'])
  expect(allowed('MEMBER')).toEqual(['OWNER', 'ADMIN', 'MEMBER'])
})
