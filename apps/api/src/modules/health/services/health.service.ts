import type { HealthResponse } from '@fallas-fc/contracts'
import type { HealthRepository } from '../repositories/health.repository'

const DEFAULT_TIMEOUT_MS = 2000

export interface HealthService {
  check(): Promise<HealthResponse>
}

export function createHealthService(
  repository: HealthRepository,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): HealthService {
  return {
    async check() {
      const isUp = await respondsInTime(repository.ping(), timeoutMs)
      return {
        status: isUp ? 'ok' : 'degraded',
        database: isUp ? 'up' : 'down',
        checkedAt: new Date().toISOString(),
      }
    },
  }
}

async function respondsInTime(ping: Promise<void>, timeoutMs: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => {
      resolve(false)
    }, timeoutMs)
  })
  const answered = ping.then(
    () => true,
    () => false,
  )

  try {
    return await Promise.race([answered, timeout])
  } finally {
    clearTimeout(timer)
  }
}
