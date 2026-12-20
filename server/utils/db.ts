import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as schema from '../db/schema'

let db: ReturnType<typeof drizzle<typeof schema>> | undefined

/** libSQL: a local SQLite file in development, Turso (or any libSQL server) in production. */
export function useDb() {
  if (!db) {
    const { databaseUrl, databaseAuthToken } = useRuntimeConfig()
    const client = createClient({ url: databaseUrl, authToken: databaseAuthToken || undefined })
    db = drizzle(client, { schema })
  }
  return db
}
