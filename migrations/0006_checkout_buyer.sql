-- Win-back verifiability (owner, 2026-12): checkout records must carry the
-- signed-in buyer's identity so "who abandoned payment" can be verified later,
-- and a win-back reminder may be sent at most once, only for an order with a
-- real expiry, a verified buyer and that buyer's explicit consent.
ALTER TABLE orders ADD COLUMN buyer_email TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN winback_consent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN winback_reminded_at INTEGER;
CREATE INDEX IF NOT EXISTS idx_orders_buyer_email ON orders (buyer_email);
