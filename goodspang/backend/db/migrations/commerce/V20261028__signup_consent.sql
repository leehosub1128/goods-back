BEGIN;
-- Existing members remain NULL: consent must never be inferred retroactively.
ALTER TABLE member ADD COLUMN IF NOT EXISTS agreement_version varchar(32);
ALTER TABLE member ADD COLUMN IF NOT EXISTS terms_agreed_at timestamp;
ALTER TABLE member ADD COLUMN IF NOT EXISTS privacy_agreed_at timestamp;
ALTER TABLE member ADD COLUMN IF NOT EXISTS marketing_agreed_at timestamp;
COMMIT;
