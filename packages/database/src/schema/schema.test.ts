import { describe, expect, test } from 'bun:test'
import { is } from 'drizzle-orm'
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core'
import * as schema from '.'

const tables = Object.values(schema)
  .filter((entry) => is(entry, PgTable))
  .map((table) => getTableConfig(table))

describe('schema', () => {
  // Supabase exposes the public schema over REST with the browser key.
  test.each(tables.map((table) => [table.name, table] as const))(
    '%s has row level security enabled',
    (_, table) => {
      expect(table.enableRLS).toBe(true)
    },
  )
})
