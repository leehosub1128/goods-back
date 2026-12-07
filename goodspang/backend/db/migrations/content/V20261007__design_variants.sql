BEGIN;
SELECT pg_advisory_xact_lock(20261007);
CREATE TABLE IF NOT EXISTS app_schema_migration (version varchar(100) PRIMARY KEY, applied_at timestamp NOT NULL DEFAULT now());
ALTER TABLE ai_design_version ADD COLUMN IF NOT EXISTS variant_name varchar(255);
ALTER TABLE ai_design_version ADD COLUMN IF NOT EXISTS parent_version_id bigint;
ALTER TABLE ai_design_version ADD COLUMN IF NOT EXISTS thumbnail_url text;
CREATE INDEX IF NOT EXISTS ix_design_document_member_created ON ai_design_document (member_id, created_at);
INSERT INTO app_schema_migration(version) VALUES ('20261007-design-variants') ON CONFLICT DO NOTHING;
COMMIT;
