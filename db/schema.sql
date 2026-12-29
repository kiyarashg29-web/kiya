-- MULTIVERSE WAR — Cloudflare D1 schema (optional shared multiplayer foundation).
-- Fresh databases: apply this file directly:
--   wrangler d1 execute multiverse-war --file=db/schema.sql
-- Existing databases: use server/migrations/ instead (wrangler d1 migrations apply).
-- The single-player build does not need this; it is here so the shared backend
-- can be enabled without redesigning storage.

CREATE TABLE IF NOT EXISTS players (
  telegram_id INTEGER PRIMARY KEY,       -- verified server-side from initData, never from client claims
  save_json   TEXT    NOT NULL DEFAULT '{}', -- the same versioned GameState JSON the client keeps in localStorage
  power       INTEGER NOT NULL DEFAULT 0, -- range-validated claimed empire power for ranking (see BACKEND.md limits)
  linked_id   INTEGER,                    -- account linking: the other verified telegram_id this account is linked to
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

-- V14: idempotent reward claims. The UNIQUE pair guarantees at most one grant
-- per (player, claim key) — client retries are safe, double-claims impossible.
CREATE TABLE IF NOT EXISTS reward_claims (
  telegram_id INTEGER NOT NULL,
  claim_key   TEXT    NOT NULL,
  kind        TEXT    NOT NULL,
  amount      INTEGER NOT NULL,
  created_at  TEXT    NOT NULL,
  PRIMARY KEY (telegram_id, claim_key)
);

-- V14: account-link codes. Only the SHA-256 hash of the code is stored;
-- codes expire after 10 minutes and are single-use.
CREATE TABLE IF NOT EXISTS link_codes (
  code_hash   TEXT PRIMARY KEY,
  telegram_id INTEGER NOT NULL,
  expires_at  TEXT NOT NULL,
  used_at     TEXT
);

CREATE INDEX IF NOT EXISTS idx_link_codes_owner ON link_codes (telegram_id);

-- V14: append-only audit trail for sensitive operations (claims, linking).
CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_id INTEGER NOT NULL,
  action      TEXT    NOT NULL,
  detail      TEXT    NOT NULL DEFAULT '',
  created_at  TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log (telegram_id, created_at DESC);
