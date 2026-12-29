-- MULTIVERSE WAR — migration 0002 (V14): idempotent claims, account linking, audit log.
ALTER TABLE players ADD COLUMN linked_id INTEGER;
CREATE TABLE IF NOT EXISTS reward_claims (
  telegram_id INTEGER NOT NULL,
  claim_key   TEXT    NOT NULL,
  kind        TEXT    NOT NULL,
  amount      INTEGER NOT NULL,
  created_at  TEXT    NOT NULL,
  PRIMARY KEY (telegram_id, claim_key)
);
CREATE TABLE IF NOT EXISTS link_codes (
  code_hash   TEXT PRIMARY KEY,
  telegram_id INTEGER NOT NULL,
  expires_at  TEXT NOT NULL,
  used_at     TEXT
);
CREATE INDEX IF NOT EXISTS idx_link_codes_owner ON link_codes (telegram_id);
CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_id INTEGER NOT NULL,
  action      TEXT    NOT NULL,
  detail      TEXT    NOT NULL DEFAULT '',
  created_at  TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log (telegram_id, created_at DESC);
