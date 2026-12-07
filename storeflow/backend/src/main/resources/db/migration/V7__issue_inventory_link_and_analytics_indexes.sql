ALTER TABLE issue
    ADD COLUMN inventory_item_id BIGINT REFERENCES inventory_item(inventory_item_id);

CREATE INDEX issue_inventory_item_id_idx ON issue(inventory_item_id);
CREATE INDEX issue_store_created_at_idx ON issue(store_id, created_at);
CREATE INDEX issue_store_type_location_idx ON issue(store_id, issue_type, location);
