CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('teacher','studio')),
  period TEXT NOT NULL CHECK (period IN ('month','year')),
  trial_requested INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL,
  stripe_session TEXT UNIQUE,
  stripe_customer TEXT,
  stripe_subscription TEXT,
  expires_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_open_per_user ON orders (user_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders (stripe_customer);
CREATE INDEX IF NOT EXISTS idx_orders_subscription ON orders (stripe_subscription);

CREATE TABLE IF NOT EXISTS plans (
  user_id TEXT PRIMARY KEY,
  stripe_customer TEXT NOT NULL UNIQUE,
  stripe_subscription TEXT NOT NULL UNIQUE,
  tier TEXT NOT NULL CHECK (tier IN ('teacher','studio')),
  period TEXT NOT NULL CHECK (period IN ('month','year')),
  status TEXT NOT NULL,
  anchor_at INTEGER NOT NULL,
  valid_from INTEGER NOT NULL,
  valid_until INTEGER NOT NULL,
  cancel_at_end INTEGER NOT NULL,
  version INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_plans_valid_until ON plans (valid_until);

CREATE TABLE IF NOT EXISTS pay_event_receipts (
  event_id TEXT PRIMARY KEY,
  applied_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pay_event_receipts_applied ON pay_event_receipts (applied_at);
