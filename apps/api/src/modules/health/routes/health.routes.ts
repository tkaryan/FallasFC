import { Hono } from 'hono'
import type { HealthService } from '../services/health.service'

export function createHealthRoutes(service: HealthService) {
  return new Hono().get('/', async (c) => {
    const health = await service.check()
    return c.json(health, health.status === 'ok' ? 200 : 503)
  })
}
