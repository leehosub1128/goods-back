-- V19 is already used by inventory receipts; restore the omitted constraint fix forward-only.
ALTER TABLE issue_history DROP CONSTRAINT IF EXISTS issue_history_action_check;
ALTER TABLE issue_history ADD CONSTRAINT issue_history_action_check CHECK
    (action IN ('CREATED', 'UPDATED', 'ATTACHMENTS_ADDED', 'ASSIGNED', 'STATUS_CHANGED', 'COMMENTED', 'ATTACHMENT_DELETED'));
