import { sqlite } from './client'

let initialized = false

export function initDb() {
  if (initialized) {
    return
  }

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS shows (
      id TEXT PRIMARY KEY,
      tmdb_id INTEGER NOT NULL UNIQUE,
      name TEXT NOT NULL,
      poster_path TEXT,
      first_air_date TEXT,
      overview TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS phrase_sets (
      id TEXT PRIMARY KEY,
      show_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(show_id) REFERENCES shows(id)
    );

    CREATE TABLE IF NOT EXISTS phrases (
      id TEXT PRIMARY KEY,
      phrase_set_id TEXT NOT NULL,
      text TEXT NOT NULL,
      normalized_text TEXT NOT NULL,
      position INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(phrase_set_id) REFERENCES phrase_sets(id),
      UNIQUE(phrase_set_id, normalized_text)
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      phrase_set_id TEXT NOT NULL,
      status TEXT NOT NULL,
      game_mode TEXT NOT NULL,
      podium_size INTEGER NOT NULL DEFAULT 3,
      max_players INTEGER NOT NULL DEFAULT 12,
      host_player_id TEXT,
      created_at INTEGER NOT NULL,
      started_at INTEGER,
      finished_at INTEGER,
      FOREIGN KEY(phrase_set_id) REFERENCES phrase_sets(id)
    );

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      nickname TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      is_host INTEGER NOT NULL DEFAULT 0,
      peak_line_count INTEGER NOT NULL DEFAULT 0,
      first_reached_peak_at INTEGER,
      joined_at INTEGER NOT NULL,
      left_at INTEGER,
      FOREIGN KEY(room_id) REFERENCES rooms(id)
    );

    CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      player_id TEXT NOT NULL UNIQUE,
      signature TEXT NOT NULL,
      cells_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(room_id) REFERENCES rooms(id),
      FOREIGN KEY(player_id) REFERENCES players(id),
      UNIQUE(room_id, signature)
    );

    CREATE TABLE IF NOT EXISTS marks (
      room_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      cell_index INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY(room_id, player_id, cell_index),
      FOREIGN KEY(room_id) REFERENCES rooms(id),
      FOREIGN KEY(player_id) REFERENCES players(id)
    );

    CREATE TABLE IF NOT EXISTS winners (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      rank INTEGER,
      score INTEGER,
      shared INTEGER NOT NULL DEFAULT 0,
      won_at INTEGER NOT NULL,
      FOREIGN KEY(room_id) REFERENCES rooms(id),
      FOREIGN KEY(player_id) REFERENCES players(id),
      UNIQUE(room_id, player_id)
    );
  `)

  initialized = true
}
