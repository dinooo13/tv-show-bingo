import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'

const dbFile = process.env.DB_FILE || 'data/bingo.sqlite'

mkdirSync(dirname(dbFile), { recursive: true })

export const sqlite = new Database(dbFile)
sqlite.pragma('journal_mode = WAL')

export const db = drizzle(sqlite)
