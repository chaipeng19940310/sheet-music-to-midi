-- The site's event record: one row per visit and per key action (see owner-accounts.md, "Events").
-- occurred_at is epoch seconds; id is "evt_" + 16 hex for a browser event, "evs_" + 16 hex for a
-- server event the Worker records itself (purchase, refund, checkout_started).
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL,
  occurred_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events (occurred_at);
