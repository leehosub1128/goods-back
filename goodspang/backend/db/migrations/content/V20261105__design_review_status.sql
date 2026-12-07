BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE ai_design_document ADD COLUMN IF NOT EXISTS review_status varchar(20) DEFAULT 'PENDING';
UPDATE ai_design_document SET review_status = 'PENDING' WHERE review_status IS NULL;
ALTER TABLE ai_design_document ALTER COLUMN review_status SET DEFAULT 'PENDING';
ALTER TABLE ai_design_document ALTER COLUMN review_status SET NOT NULL;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conrelid = 'ai_design_document'::regclass
                     AND conname = 'ai_design_document_review_status_check') THEN
        ALTER TABLE ai_design_document ADD CONSTRAINT ai_design_document_review_status_check
            CHECK (review_status IN ('PENDING', 'APPROVED', 'REJECTED'));
    END IF;
END $$;
COMMIT;
