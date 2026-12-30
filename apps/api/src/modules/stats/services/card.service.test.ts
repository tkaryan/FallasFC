import type { PlayerSkill } from '@fallas-fc/contracts'
import { describe, expect, test } from 'bun:test'
import { ApiException } from '../../../shared/api-exception'
import type { Appearance } from '../repositories/stats.repository'
import { createCardService } from './card.service'

const avatar = {
  skinTone: 1,
  hairStyle: 0,
  hairColor: 0,
  jerseyNumber: 9,
  preferredPosition: null,
}
const viewer = (playerId: string) => ({ userId: `user-${playerId}`, playerId })
const goalsIn = (teamId: string, goals: number) =>
  ({
    teamId,
    goals,
    assists: 0,
    votes: 0,
    playerId: 'ana',
    matchId: teamId,
    participantId: teamId,
    attended: true,
    endsAt: new Date(0),
  }) as Appearance

function setup() {
  const ratings: { raterId: string; skill: PlayerSkill; score: number }[] = []
  const service = createCardService({
    cards: {
      findPlayer: (id) => Promise.resolve(id === 'ana' ? { name: 'Ana', avatar } : null),
      sharedTeams: (_, other) => Promise.resolve(other === 'stranger' ? [] : ['shared']),
      ratings: () => Promise.resolve(ratings),
      rate: (_, raterId, { skill, score }) => {
        const previous = ratings.findIndex((r) => r.raterId === raterId && r.skill === skill)
        if (previous >= 0) ratings.splice(previous, 1)
        ratings.push({ raterId, skill, score })
        return Promise.resolve()
      },
    },
    stats: { appearances: () => Promise.resolve([goalsIn('shared', 2), goalsIn('private', 5)]) },
  })
  return { service }
}

describe('player card', () => {
  test('shows the own score until teammates have a say', async () => {
    const { service } = setup()
    const speed = async (who: string) => (await service.get('ana', viewer(who))).skills[0]
    expect(await speed('ana')).toMatchObject({ own: null, average: null, raters: 0 })

    await service.rate('ana', viewer('ana'), { skill: 'SPEED', score: 5 })
    expect((await service.get('ana', viewer('beto'))).overall).toBe(5)

    await service.rate('ana', viewer('beto'), { skill: 'SPEED', score: 5 })
    await service.rate('ana', viewer('carla'), { skill: 'SPEED', score: 1 })
    await service.rate('ana', viewer('carla'), { skill: 'SPEED', score: 2 })
    expect(await speed('carla')).toEqual({
      skill: 'SPEED',
      own: 5,
      average: 3.5,
      raters: 2,
      agreeing: 1,
      mine: 2,
    })
    expect((await service.get('ana', viewer('beto'))).overall).toBe(3.5)
  })

  test('counts only the matches of shared teams for others', async () => {
    const { service } = setup()
    expect(await service.get('ana', viewer('ana'))).toMatchObject({ goals: 7, isSelf: true })
    expect(await service.get('ana', viewer('beto'))).toMatchObject({ goals: 2, isSelf: false })
  })

  test('is closed to strangers, to read and to rate', () => {
    const { service } = setup()
    expect(service.get('ana', viewer('stranger'))).rejects.toBeInstanceOf(ApiException)
    expect(
      service.rate('ana', viewer('stranger'), { skill: 'GRIT', score: 1 }),
    ).rejects.toBeInstanceOf(ApiException)
    expect(service.get('ghost', viewer('ghost'))).rejects.toBeInstanceOf(ApiException)
  })
})
