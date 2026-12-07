ALTER TABLE member ADD COLUMN role_selection_required BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE member SET role_selection_required = TRUE
WHERE LEFT(login_id, 7) = 'social_' AND role = 'STAFF' AND deleted = FALSE;
