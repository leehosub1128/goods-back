-- Apply to the commerce database before deploying the new application.
-- Do not backfill historical ownership/evidence from mutable current content.
BEGIN;
ALTER TABLE content_report ADD COLUMN IF NOT EXISTS owner_id_snapshot bigint;
ALTER TABLE content_report ADD COLUMN IF NOT EXISTS evidence_snapshot text;
-- No owner foreign key: the report must survive removal of its original account.
COMMIT;
