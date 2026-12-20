import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as schema from '../db/schema'
import { databaseCredentials } from '../db/credentials'

let db: ReturnType<typeof drizzle<typeof schema>> | undefined

/** libSQL: a local SQLite file in development, Turso in production. */
export function useDb() {
  if (!db) db = drizzle(createClient(databaseCredentials()), { schema })
  return db
}
