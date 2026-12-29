-- MULTIVERSE WAR — migration 0001: baseline schema (same as original db/schema.sql).
CREATE TABLE IF NOT EXISTS players (
  telegram_id INTEGER PRIMARY KEY,
  save_json   TEXT    NOT NULL,
  power       INTEGER NOT NULL DEFAULT 0,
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
  role        TEXT    NOT NULL DEFAULT 'member',
  points      INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (alliance_id, telegram_id)
);
