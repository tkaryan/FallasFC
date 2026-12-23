import type { Database } from '@fallas-fc/database'
import { sql } from 'drizzle-orm'

export interface HealthRepository {
  /** Rejects when the database cannot answer a query. */
  ping(): Promise<void>
}

export function createHealthRepository(database: Database): HealthRepository {
  return {
    async ping() {
      await database.execute(sql`select 1`)
    },
  }
}
