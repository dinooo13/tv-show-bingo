import { integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const shows = sqliteTable('shows', {
  id: text('id').primaryKey(),
  tmdbId: integer('tmdb_id').notNull().unique(),
  name: text('name').notNull(),
  posterPath: text('poster_path'),
  firstAirDate: text('first_air_date'),
  overview: text('overview'),
  createdAt: integer('created_at').notNull()
})

export const phraseSets = sqliteTable('phrase_sets', {
  id: text('id').primaryKey(),
  showId: text('show_id').notNull().references(() => shows.id),
  createdAt: integer('created_at').notNull()
})

export const phrases = sqliteTable(
  'phrases',
  {
    id: text('id').primaryKey(),
    phraseSetId: text('phrase_set_id').notNull().references(() => phraseSets.id),
    text: text('text').notNull(),
    normalizedText: text('normalized_text').notNull(),
    position: integer('position').notNull(),
    createdAt: integer('created_at').notNull()
  },
  (table) => [
    uniqueIndex('phrases_set_normalized_idx').on(table.phraseSetId, table.normalizedText)
  ]
)

export const rooms = sqliteTable('rooms', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  phraseSetId: text('phrase_set_id').notNull().references(() => phraseSets.id),
  status: text('status').notNull(),
  gameMode: text('game_mode').notNull(),
  podiumSize: integer('podium_size').notNull().default(3),
  maxPlayers: integer('max_players').notNull().default(12),
  hostPlayerId: text('host_player_id'),
  createdAt: integer('created_at').notNull(),
  startedAt: integer('started_at'),
  finishedAt: integer('finished_at')
})

export const players = sqliteTable('players', {
  id: text('id').primaryKey(),
  roomId: text('room_id').notNull().references(() => rooms.id),
  nickname: text('nickname').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  isHost: integer('is_host').notNull().default(0),
  peakLineCount: integer('peak_line_count').notNull().default(0),
  firstReachedPeakAt: integer('first_reached_peak_at'),
  joinedAt: integer('joined_at').notNull(),
  leftAt: integer('left_at')
})

export const cards = sqliteTable(
  'cards',
  {
    id: text('id').primaryKey(),
    roomId: text('room_id').notNull().references(() => rooms.id),
    playerId: text('player_id').notNull().unique().references(() => players.id),
    signature: text('signature').notNull(),
    cellsJson: text('cells_json').notNull(),
    createdAt: integer('created_at').notNull()
  },
  (table) => [uniqueIndex('cards_room_signature_idx').on(table.roomId, table.signature)]
)

export const marks = sqliteTable(
  'marks',
  {
    roomId: text('room_id').notNull().references(() => rooms.id),
    playerId: text('player_id').notNull().references(() => players.id),
    cellIndex: integer('cell_index').notNull(),
    createdAt: integer('created_at').notNull()
  },
  (table) => [primaryKey({ columns: [table.roomId, table.playerId, table.cellIndex] })]
)

export const winners = sqliteTable(
  'winners',
  {
    id: text('id').primaryKey(),
    roomId: text('room_id').notNull().references(() => rooms.id),
    playerId: text('player_id').notNull().references(() => players.id),
    rank: integer('rank'),
    score: integer('score'),
    shared: integer('shared').notNull().default(0),
    wonAt: integer('won_at').notNull()
  },
  (table) => [uniqueIndex('winners_room_player_idx').on(table.roomId, table.playerId)]
)

export type RoomRow = typeof rooms.$inferSelect
export type PlayerRow = typeof players.$inferSelect
export type WinnerRow = typeof winners.$inferSelect
