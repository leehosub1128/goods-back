ALTER TABLE notification ADD COLUMN store_id BIGINT REFERENCES store(store_id);
ALTER TABLE notification ADD COLUMN issue_id BIGINT;
