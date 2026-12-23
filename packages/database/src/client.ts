import { SQL } from 'bun'
import { drizzle } from 'drizzle-orm/bun-sql'
import * as relations from './relations'
import * as tables from './schema'

const schema = { ...tables, ...relations }

const CONNECTION_TIMEOUT_SECONDS = 5

export function createDatabase(url: string) {
  const client = new SQL({ url, connectionTimeout: CONNECTION_TIMEOUT_SECONDS })
  return drizzle({ client, schema, casing: 'snake_case' })
}

export type Database = ReturnType<typeof createDatabase>
