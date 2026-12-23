import { Hono } from 'hono'
import { z } from 'zod'
import { ApiException } from '../../../shared/api-exception'
import type { RequireAuth } from '../../auth'
import type { PlayerRepository } from '../repositories/player.repository'

export function createPlayerRoutes(repository: PlayerRepository, requireAuth: RequireAuth) {
  return new Hono().get('/:playerId', requireAuth, async (c) => {
    const playerId = z.uuid().safeParse(c.req.param('playerId'))
    const player = playerId.success
      ? await repository.findVisible(playerId.data, c.var.identity.userId)
      : null
    if (!player) throw new ApiException(404, 'PLAYER_NOT_FOUND', 'No encontramos a este jugador.')
    return c.json(player)
  })
}
