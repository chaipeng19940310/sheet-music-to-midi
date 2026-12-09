-- The payment test harness and the Worker share this documented session shape.
-- OAuth's own users/sessions tables remain separate; no password or secret is
-- stored here. Token cookies are always compared by their SHA-256 hash.
CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_sub TEXT NOT NULL,
  user_email TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_user ON shipsite_sessions (user_sub);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_expiry ON shipsite_sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_id);
