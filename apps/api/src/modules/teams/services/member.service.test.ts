import type { TeamMember, TeamRole } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import type { MemberRepository } from '../repositories/member.repository'
import { createMemberService } from './member.service'

const member = (id: string, role: TeamRole): TeamMember => ({
  id,
  playerId: `player-${id}`,
  fullName: id,
  nickname: null,
  preferredPosition: null,
  role,
  email: `${id}@example.com`,
})
const everyone = [
  member('owner', 'OWNER'),
  member('admin', 'ADMIN'),
  member('other-admin', 'ADMIN'),
  member('player', 'MEMBER'),
]
const actor = (id: string) => {
  const found = everyone.find((entry) => entry.id === id)
  if (!found) throw new Error(id)
  return { playerId: found.playerId, role: found.role }
}

function setup(overrides: Partial<MemberRepository> = {}) {
  const removed: string[] = []
  const service = createMemberService({
    list: () => Promise.resolve(everyone),
    find: (_, id) => Promise.resolve(everyone.find((entry) => entry.id === id) ?? null),
    findPlayerIdByEmail: () => Promise.resolve(null),
    add: () => Promise.resolve(null),
    setRole: () => Promise.resolve(true),
    remove: (_, target) => {
      removed.push(target.id)
      return Promise.resolve(true)
    },
    ...overrides,
  })
  return { service, removed }
}

const statusOf = (promise: Promise<unknown>) =>
  promise.then(
    () => 200,
    (error: unknown) => (error as { status: number }).status,
  )

describe('member service', () => {
  test.each([
    ['owner', 'admin', 200],
    ['owner', 'player', 200],
    ['admin', 'player', 200],
    ['admin', 'admin', 200],
    ['player', 'player', 200],
    ['admin', 'other-admin', 403],
    ['admin', 'owner', 403],
    ['owner', 'owner', 403],
    ['player', 'admin', 403],
  ])('%s removing %s answers %d', async (who, target, status) => {
    const { service, removed } = setup()
    expect(await statusOf(service.remove('team', target, actor(who)))).toBe(status)
    expect(removed).toEqual(status === 200 ? [target] : [])
  })

  test('only administrators see the emails', async () => {
    const { service } = setup()
    const asPlayer = await service.list('team', actor('player'))
    const asAdmin = await service.list('team', actor('admin'))
    expect(asPlayer.every((entry) => entry.email === null)).toBe(true)
    expect(asAdmin.every((entry) => entry.email !== null)).toBe(true)
  })

  test('never changes the role of the owner', async () => {
    expect(await statusOf(setup().service.setRole('team', 'owner', 'MEMBER'))).toBe(403)
  })

  test('explains why someone cannot be added', async () => {
    expect(await statusOf(setup().service.add('team', 'x@example.com'))).toBe(404)
    const known = setup({ findPlayerIdByEmail: () => Promise.resolve('player-player') })
    expect(await statusOf(known.service.add('team', 'player@example.com'))).toBe(409)
  })
})
