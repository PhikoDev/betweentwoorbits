/**
 * The database to use, shared by the server, drizzle-kit and the migrate script.
 * NUXT_DATABASE_URL wins if set; then the variables the Turso integration adds to a Vercel
 * project; then a local SQLite file for development. On Vercel a local file would be lost
 * between requests, so that case fails loudly instead.
 */
export const LOCAL_DATABASE_URL = 'file:.data/orders.db'

export function databaseCredentials(env: Record<string, string | undefined> = process.env): { url: string; authToken?: string } {
  const url = env.NUXT_DATABASE_URL || env.TURSO_DATABASE_URL || LOCAL_DATABASE_URL
  const authToken = (env.NUXT_DATABASE_URL ? env.NUXT_DATABASE_AUTH_TOKEN : env.TURSO_AUTH_TOKEN) || undefined
  if (env.VERCEL && url.startsWith('file:')) {
    throw new Error('No database is connected: set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN (the Turso integration does this).')
  }
  return { url, authToken }
}
