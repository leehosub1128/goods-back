ALTER TABLE improvement_checklist_assignment
    ADD COLUMN repeat_rule VARCHAR(10) NOT NULL DEFAULT 'ONCE';

ALTER TABLE improvement_checklist_assignment
    ADD CONSTRAINT improvement_checklist_assignment_repeat_check
        CHECK (repeat_rule IN ('ONCE', 'DAILY'));

ALTER TABLE improvement_checklist_completion
    ADD COLUMN completed_on DATE;

UPDATE improvement_checklist_completion
SET completed_on = CAST(completed_at AS DATE);

ALTER TABLE improvement_checklist_completion
    ALTER COLUMN completed_on SET NOT NULL;

ALTER TABLE improvement_checklist_completion
    DROP CONSTRAINT improvement_checklist_completion_unique;

ALTER TABLE improvement_checklist_completion
    ADD CONSTRAINT improvement_checklist_completion_day_unique
        UNIQUE (assignment_id, task_id, completed_on);
