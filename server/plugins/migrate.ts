import { mkdirSync } from 'node:fs'
import { migrate } from 'drizzle-orm/libsql/migrator'

/** Development convenience: apply migrations on start. Production runs `pnpm db:migrate` on deploy. */
export default defineNitroPlugin(async () => {
  if (!import.meta.dev) return
  mkdirSync('.data', { recursive: true })
  await migrate(useDb(), { migrationsFolder: './server/db/migrations' })
})
