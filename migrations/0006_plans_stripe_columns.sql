-- B1 root cause: plans.stripe_customer / stripe_subscription were NOT NULL UNIQUE.
-- A checkout.session.completed webhook arrives before the subscription id exists
-- (and trials may have no customer yet), so the grant INSERT threw, the webhook
-- answered 503 sync_retry and the plan was never granted. A buyer re-subscribing
-- after a cancel also violated UNIQUE(stripe_customer). Rebuild the table with
-- nullable stripe columns and plain (non-unique) indexes.
CREATE TABLE plans_rebuilt (
  user_id TEXT PRIMARY KEY,
  stripe_customer TEXT,
  stripe_subscription TEXT,
  tier TEXT NOT NULL CHECK (tier IN ('teacher','studio')),
  period TEXT NOT NULL CHECK (period IN ('month','year')),
  status TEXT NOT NULL,
  anchor_at INTEGER NOT NULL,
  valid_from INTEGER NOT NULL,
  valid_until INTEGER NOT NULL,
  cancel_at_end INTEGER NOT NULL,
  version INTEGER NOT NULL
);
INSERT INTO plans_rebuilt (user_id, stripe_customer, stripe_subscription, tier, period, status, anchor_at, valid_from, valid_until, cancel_at_end, version)
  SELECT user_id, stripe_customer, stripe_subscription, tier, period, status, anchor_at, valid_from, valid_until, cancel_at_end, version FROM plans;
DROP TABLE plans;
ALTER TABLE plans_rebuilt RENAME TO plans;
CREATE INDEX IF NOT EXISTS idx_plans_stripe_customer ON plans (stripe_customer);
CREATE INDEX IF NOT EXISTS idx_plans_stripe_subscription ON plans (stripe_subscription);
