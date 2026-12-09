CREATE TABLE IF NOT EXISTS page_batches (
  user_id TEXT NOT NULL,
  batch_key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  successful_pages INTEGER NOT NULL CHECK (successful_pages > 0),
  project_pages INTEGER NOT NULL CHECK (project_pages >= successful_pages),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, batch_key)
);
CREATE INDEX IF NOT EXISTS idx_page_batches_window ON page_batches (user_id, window_start);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contact_created ON shipsite_contact_messages (created_at);

CREATE TABLE IF NOT EXISTS rate_windows (
  scope TEXT NOT NULL,
  subject_hash TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  hits INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (scope, subject_hash, window_start)
);
CREATE INDEX IF NOT EXISTS idx_rate_windows_expires ON rate_windows (expires_at);
