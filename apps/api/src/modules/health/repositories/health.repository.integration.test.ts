import { createDatabase } from '@fallas-fc/database'
import { describe, test } from 'bun:test'
import { createHealthRepository } from './health.repository'

const url = process.env.TEST_DATABASE_URL

// Requires a dedicated test database; skipped when it is not configured.
describe.skipIf(!url)('health repository', () => {
  test('pings PostgreSQL', async () => {
    const database = createDatabase(url ?? '')
    try {
      await createHealthRepository(database).ping()
    } finally {
      await database.$client.close()
    }
  })
})
