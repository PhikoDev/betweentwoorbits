/**
 * Applies the migrations in server/db/migrations to the configured database.
 *   pnpm db:migrate            local file, or whatever the environment points at
 *   pnpm db:migrate:vercel     the database in .env.local (from `vercel env pull`)
 */
import { mkdirSync } from 'node:fs'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { databaseCredentials } from '../server/db/credentials'

const creds = databaseCredentials()
if (creds.url.startsWith('file:')) mkdirSync('.data', { recursive: true })
const where = creds.url.startsWith('file:') ? creds.url : new URL(creds.url.replace(/^libsql:/, 'https:')).host
console.log(`Migrating ${where} …`)
await migrate(drizzle(createClient(creds)), { migrationsFolder: './server/db/migrations' })
console.log('Done.')
