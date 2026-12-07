ALTER TABLE inventory_item
    ADD COLUMN photo_storage_key VARCHAR(80),
    ADD COLUMN photo_original_name VARCHAR(255),
    ADD COLUMN photo_content_type VARCHAR(20),
    ADD COLUMN photo_size BIGINT;
