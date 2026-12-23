import { updateProfileSchema } from '@fallas-fc/contracts'
import { Hono } from 'hono'
import { validateJson } from '../../../shared/validate-json'
import type { RequireAuth } from '../../auth'
import type { ProfileService } from '../services/profile.service'

export function createMeRoutes(service: ProfileService, requireAuth: RequireAuth) {
  return new Hono()
    .get('/', requireAuth, async (c) => c.json(await service.get(c.var.identity)))
    .patch('/', requireAuth, validateJson(updateProfileSchema), async (c) =>
      c.json(await service.update(c.var.identity, c.req.valid('json'))),
    )
}
