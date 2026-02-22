import { defineConfig } from 'drizzle-kit'

const dbFile = process.env.DB_FILE || 'data/bingo.sqlite'

export default defineConfig({
  schema: './server/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials: {
    url: dbFile
  }
})
