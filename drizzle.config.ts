import { defineConfig } from 'drizzle-kit'
import { databaseCredentials } from './server/db/credentials'

export default defineConfig({
  dialect: 'turso',
  schema: './server/db/schema.ts',
  out: './server/db/migrations',
  dbCredentials: databaseCredentials(),
})
