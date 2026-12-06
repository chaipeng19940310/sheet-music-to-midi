ALTER TABLE shipsite_contact_messages ADD COLUMN content_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_contact_content ON shipsite_contact_messages (content_hash);
