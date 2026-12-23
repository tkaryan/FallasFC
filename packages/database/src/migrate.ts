import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { migrate } from 'drizzle-orm/bun-sql/migrator'
import { createDatabase } from './client'

const migrationsFolder = join(import.meta.dir, '..', 'migrations')

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is required to run migrations')

if (!existsSync(join(migrationsFolder, 'meta', '_journal.json'))) {
  console.log('No migrations found. Run `bun db:generate` after defining the schema.')
  process.exit(0)
}

const database = createDatabase(url)
try {
  await migrate(database, { migrationsFolder })
  console.log('Migrations applied.')
} finally {
  await database.$client.close()
}
