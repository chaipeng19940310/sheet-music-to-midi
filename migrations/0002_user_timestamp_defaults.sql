-- Live `users` declared created_at/updated_at NOT NULL with no DEFAULT, so a Worker
-- version that inserts only (id, google_sub, email) throws a NOT NULL error and the
-- sign-in route answers {"error":"db_unavailable"}. Give both columns a real default
-- (SQLite needs the table rebuilt to add one), keeping every existing row.
CREATE TABLE users_new (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  display_name TEXT,
  google_sub TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

INSERT INTO users_new (id, email, display_name, google_sub, created_at, updated_at)
  SELECT id, email, display_name, google_sub, created_at, updated_at FROM users;

-- DROP TABLE users fires sessions' ON DELETE CASCADE; keep the rows across the rebuild.
CREATE TABLE sessions_backup AS SELECT token_hash, user_id, kind, expires_at FROM sessions;

DROP TABLE users;
ALTER TABLE users_new RENAME TO users;

DELETE FROM sessions;
INSERT INTO sessions (token_hash, user_id, kind, expires_at)
  SELECT token_hash, user_id, kind, expires_at FROM sessions_backup;

DROP TABLE sessions_backup;
