import { createDatabase } from '@fallas-fc/database'
import { afterAll, describe, expect, test } from 'bun:test'
import { createPlayerRepository, createProfileRepository } from '../../players'
import { createMemberRepository } from './member.repository'
import { createPaymentAccountRepository } from './payment-account.repository'
import { createTeamRepository } from './team.repository'

const url = process.env.TEST_DATABASE_URL

// Requires a dedicated, migrated test database; skipped when it is not configured.
describe.skipIf(!url)('team repositories', () => {
  const database = createDatabase(url ?? 'postgres://localhost/unused')
  const profiles = createProfileRepository(database)
  const teams = createTeamRepository(database)
  const members = createMemberRepository(database)
  const accounts = createPaymentAccountRepository(database)
  const players = createPlayerRepository(database)

  afterAll(() => database.$client.close())

  async function newPlayer() {
    const userId = crypto.randomUUID()
    const email = `${userId}@example.com`
    await profiles.save({ userId, email, fullName: 'Jugador' })
    const profile = await profiles.findByUserId(userId)
    if (!profile) throw new Error('Fixture was not created')
    return { userId, email, playerId: profile.playerId }
  }

  test('creates a team with its owner and default settings', async () => {
    const owner = await newPlayer()
    const teamId = await teams.create(owner.playerId, { name: 'Equipo', primaryColor: '#14532d' })
    expect(await teams.listForMember(owner.userId)).toMatchObject([
      { id: teamId, role: 'OWNER', primaryColor: '#14532d' },
    ])
    await teams.updateSettings(teamId, { defaultGuestLimit: 3, paymentMethods: ['CASH'] })
    expect(await teams.findSettings(teamId)).toEqual({
      defaultGuestLimit: 3,
      paymentMethods: ['CASH'],
      paymentValidationMode: 'MANUAL',
    })
  })

  test('invite is single-use; transfer and deletion require the current owner', async () => {
    const [owner, next, other] = await Promise.all([newPlayer(), newPlayer(), newPlayer()])
    const id = await teams.create(owner.playerId, { name: 'Equipo' })
    const link = await teams.invite(id, owner.playerId)
    expect(await teams.accept(link, owner.playerId)).toBe(id)
    expect(await teams.accept(link, next.playerId)).toBe(id)
    expect(await teams.accept(link, next.playerId)).toBe(id)
    expect(await teams.accept(link, other.playerId)).toBeNull()
    const target = (await members.list(id)).find((m) => m.playerId === next.playerId)
    if (!target) throw Error('Missing invited player')
    expect(await teams.transfer(id, other.playerId, target.id)).toBe(false)
    expect(await teams.transfer(id, owner.playerId, target.id)).toBe(true)
    expect(await teams.remove(id, owner.playerId)).toBe(false)
    expect(await teams.remove(id, next.playerId)).toBe(true)
    expect(await teams.findForMember(id, next.userId)).toBeNull()
    expect(await teams.accept(link, next.playerId)).toBeNull()
  })
  test('manages members and disables the accounts of whoever stops being admin', async () => {
    const [owner, other, stranger] = await Promise.all([newPlayer(), newPlayer(), newPlayer()])
    const teamId = await teams.create(owner.playerId, { name: 'Equipo' })
    expect(await members.findPlayerIdByEmail(other.email)).toBe(other.playerId)

    const memberId = await members.add(teamId, other.playerId)
    expect(await members.add(teamId, other.playerId)).toBeNull()
    const added = await members.find(teamId, memberId ?? '')
    if (!added) throw new Error('Member was not added')

    expect(await members.setRole(teamId, added, 'ADMIN')).toBe(true)
    await accounts.create(teamId, other.playerId, {
      provider: 'YAPE',
      holderName: 'Jugador',
      phone: '900000000',
    })
    expect(await members.setRole(teamId, added, 'MEMBER')).toBe(true)
    expect(await accounts.listActive(teamId)).toEqual([])

    // The role changed since it was authorized: nothing is removed.
    expect(await members.remove(teamId, added, 'ADMIN')).toBe(false)

    expect(await players.findVisible(other.playerId, owner.userId)).not.toBeNull()
    expect(await players.findVisible(other.playerId, stranger.userId)).toBeNull()
    expect(await members.remove(teamId, added, 'MEMBER')).toBe(true)
    expect(await players.findVisible(other.playerId, owner.userId)).toBeNull()
  })
})
