-- MULTIVERSE WAR — Cloudflare D1 schema (optional shared multiplayer foundation).
-- Apply with:  wrangler d1 execute multiverse-war --file=db/schema.sql
-- The single-player build does not need this; it is here so the shared backend
-- can be enabled without redesigning storage.

CREATE TABLE IF NOT EXISTS players (
  telegram_id INTEGER PRIMARY KEY,       -- verified server-side from initData, never from client claims
  save_json   TEXT    NOT NULL,          -- the same versioned GameState JSON the client keeps in localStorage
  power       INTEGER NOT NULL DEFAULT 0, -- server-recomputed/validated empire power for ranking
  updated_at  TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_players_power ON players (power DESC);

CREATE TABLE IF NOT EXISTS alliances (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  founder_id  INTEGER NOT NULL REFERENCES players(telegram_id),
  points      INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS alliance_members (
  alliance_id INTEGER NOT NULL REFERENCES alliances(id),
  telegram_id INTEGER NOT NULL REFERENCES players(telegram_id),
  role        TEXT    NOT NULL DEFAULT 'member',  -- founder | officer | member
  points      INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (alliance_id, telegram_id)
);
