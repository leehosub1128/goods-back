\set ON_ERROR_STOP on
\getenv seed_password STOREFLOW_SEED_PASSWORD
SET client_min_messages = warning;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO member (login_id, email, password, name, role, deleted, created_at, updated_at)
VALUES
  ('storeflow_owner', 'owner@storeflow.local', crypt(:'seed_password', gen_salt('bf')), '데모 점주', 'OWNER', false, '2026-07-01 09:00:00', '2026-07-01 09:00:00'),
  ('storeflow_staff', 'staff@storeflow.local', crypt(:'seed_password', gen_salt('bf')), '데모 직원', 'STAFF', false, '2026-07-01 09:05:00', '2026-07-01 09:05:00')
ON CONFLICT (login_id) DO NOTHING;

INSERT INTO store (owner_id, name, address, phone, business_type, join_code, deleted, created_at, updated_at)
SELECT m.member_id, v.name, v.address, v.phone, '카페', v.join_code, false, v.created_at, v.created_at
FROM member m
CROSS JOIN (VALUES
  ('스토어플로우 강남점', '서울 강남구 테헤란로 1', '02-555-0101', 'SF1001', timestamp '2026-07-01 10:00:00'),
  ('스토어플로우 성수점', '서울 성동구 연무장길 2', '02-555-0102', 'SF1002', timestamp '2026-07-01 10:10:00')
) AS v(name, address, phone, join_code, created_at)
WHERE m.login_id = 'storeflow_owner'
ON CONFLICT (join_code) DO NOTHING;

INSERT INTO store_member (store_id, member_id, joined_at)
SELECT s.store_id, m.member_id, '2026-07-01 11:00:00'
FROM store s CROSS JOIN member m
WHERE s.join_code IN ('SF1001', 'SF1002') AND m.login_id = 'storeflow_staff'
ON CONFLICT (store_id, member_id) DO NOTHING;

INSERT INTO inventory_item (store_id, name, current_quantity, target_quantity, reorder_point, version, created_at, updated_at)
SELECT s.store_id, '원두 1kg', 3, 12, 5, 0, '2026-07-02 08:00:00', '2026-07-02 08:00:00'
FROM store s WHERE s.join_code = 'SF1001'
  AND NOT EXISTS (SELECT 1 FROM inventory_item i WHERE i.store_id=s.store_id AND i.name='원두 1kg');

INSERT INTO issue (store_id, reporter_id, title, content, issue_type, location, assignee_id, status, priority, created_at, updated_at, version, inventory_item_id)
SELECT s.store_id, staff.member_id, '냉장 쇼케이스 온도 이상', '표시 온도가 기준보다 높습니다.', 'FAILURE', '매장 전면', owner.member_id,
       'IN_PROGRESS', 'HIGH', '2026-07-03 09:00:00', '2026-07-03 09:30:00', 0, i.inventory_item_id
FROM store s
JOIN member staff ON staff.login_id='storeflow_staff'
JOIN member owner ON owner.login_id='storeflow_owner'
LEFT JOIN inventory_item i ON i.store_id=s.store_id AND i.name='원두 1kg'
WHERE s.join_code='SF1001' AND NOT EXISTS (SELECT 1 FROM issue x WHERE x.store_id=s.store_id AND x.title='냉장 쇼케이스 온도 이상');

INSERT INTO issue_comment (issue_id, actor_id, content, created_at)
SELECT i.issue_id, m.member_id, '수리 기사 방문을 예약했습니다.', '2026-07-03 09:20:00'
FROM issue i JOIN member m ON m.login_id='storeflow_owner'
WHERE i.title='냉장 쇼케이스 온도 이상'
  AND NOT EXISTS (SELECT 1 FROM issue_comment c WHERE c.issue_id=i.issue_id AND c.content='수리 기사 방문을 예약했습니다.');

INSERT INTO issue_history (issue_id, actor_id, action, from_status, to_status, detail, created_at)
SELECT i.issue_id, m.member_id, 'STATUS_CHANGED', 'OPEN', 'IN_PROGRESS', '점주 확인', '2026-07-03 09:10:00'
FROM issue i JOIN member m ON m.login_id='storeflow_owner'
WHERE i.title='냉장 쇼케이스 온도 이상'
  AND NOT EXISTS (SELECT 1 FROM issue_history h WHERE h.issue_id=i.issue_id AND h.action='STATUS_CHANGED' AND h.created_at='2026-07-03 09:10:00');

INSERT INTO issue_preset (store_id, name, title, content, issue_type, location, created_at)
SELECT s.store_id, '시설 고장', '시설 점검 요청', '고장 상태를 확인해 주세요.', 'FAILURE', '매장', '2026-07-02 09:00:00'
FROM store s WHERE s.join_code='SF1001'
  AND NOT EXISTS (SELECT 1 FROM issue_preset p WHERE p.store_id=s.store_id AND p.name='시설 고장');

INSERT INTO notice (store_id, writer_id, title, content, pinned, created_at, updated_at)
SELECT s.store_id, m.member_id, '7월 운영 공지', '마감 체크리스트를 확인해 주세요.', true, '2026-07-02 10:00:00', '2026-07-02 10:00:00'
FROM store s JOIN member m ON m.login_id='storeflow_owner'
WHERE s.join_code='SF1001' AND NOT EXISTS (SELECT 1 FROM notice n WHERE n.store_id=s.store_id AND n.title='7월 운영 공지');

INSERT INTO notice_read (notice_id, member_id, read_at)
SELECT n.notice_id, m.member_id, '2026-07-02 10:01:00' FROM notice n JOIN member m ON m.login_id='storeflow_owner'
WHERE n.title='7월 운영 공지' ON CONFLICT (notice_id, member_id) DO NOTHING;

INSERT INTO attendance (store_id, member_id, type, recorded_at, memo, created_at, event_day)
SELECT s.store_id, m.member_id, v.type, v.at, v.memo, v.at, v.at::date
FROM store s JOIN member m ON m.login_id='storeflow_staff'
CROSS JOIN (VALUES
 ('CLOCK_IN', timestamp '2026-07-04 09:00:00', '정상 출근'),
 ('BREAK_START', timestamp '2026-07-04 12:00:00', '점심 시작'),
 ('BREAK_END', timestamp '2026-07-04 12:30:00', '점심 종료'),
 ('CLOCK_OUT', timestamp '2026-07-04 18:00:00', '정상 퇴근')
) v(type, at, memo)
WHERE s.join_code='SF1001' AND NOT EXISTS (SELECT 1 FROM attendance a WHERE a.store_id=s.store_id AND a.member_id=m.member_id AND a.recorded_at=v.at);

INSERT INTO workforce_profile (store_id, member_id, hourly_wage)
SELECT s.store_id, m.member_id, 12000 FROM store s JOIN member m ON m.login_id='storeflow_staff'
WHERE s.join_code='SF1001' ON CONFLICT (store_id, member_id) DO NOTHING;

INSERT INTO workforce_request (store_id, member_id, type, requested_date, details, status, created_at)
SELECT s.store_id, m.member_id, 'TIME_OFF', '2026-07-15', '개인 일정', 'PENDING', '2026-07-05 10:00:00'
FROM store s JOIN member m ON m.login_id='storeflow_staff'
WHERE s.join_code='SF1001' AND NOT EXISTS (SELECT 1 FROM workforce_request r WHERE r.store_id=s.store_id AND r.member_id=m.member_id AND r.requested_date='2026-07-15');

INSERT INTO attendance_approval (store_id, member_id, work_date, approved_minutes, wage_snapshot, approved_by, approved_at)
SELECT s.store_id, staff.member_id, '2026-07-04', 510, 12000, owner.member_id, '2026-07-05 09:00:00'
FROM store s JOIN member staff ON staff.login_id='storeflow_staff' JOIN member owner ON owner.login_id='storeflow_owner'
WHERE s.join_code='SF1001' ON CONFLICT (store_id, member_id, work_date) DO NOTHING;

INSERT INTO inventory_adjustment (inventory_item_id, actor_member_id, previous_quantity, quantity_delta, resulting_quantity, reason, created_at)
SELECT i.inventory_item_id, m.member_id, 5, -2, 3, '데모 판매 소진', '2026-07-04 17:00:00'
FROM inventory_item i JOIN member m ON m.login_id='storeflow_staff'
WHERE i.name='원두 1kg' AND NOT EXISTS (SELECT 1 FROM inventory_adjustment a WHERE a.inventory_item_id=i.inventory_item_id AND a.created_at='2026-07-04 17:00:00');

INSERT INTO notification (member_id, type, title, body, event_key, created_at)
SELECT m.member_id, 'ISSUE_ASSIGNED', '이슈가 배정되었습니다', '냉장 쇼케이스 온도 이상', 'seed:issue-assigned:sf1001', '2026-07-03 09:10:00+09'
FROM member m WHERE m.login_id='storeflow_owner' ON CONFLICT (event_key) DO NOTHING;

INSERT INTO improvement_checklist_template (store_id, title, created_by, created_at)
SELECT s.store_id, '주간 운영 개선', m.member_id, '2026-07-06 09:00:00'
FROM store s JOIN member m ON m.login_id='storeflow_owner'
WHERE s.join_code='SF1001' AND NOT EXISTS (SELECT 1 FROM improvement_checklist_template t WHERE t.store_id=s.store_id AND t.title='주간 운영 개선');

INSERT INTO improvement_checklist_task (template_id, title, position)
SELECT t.template_id, v.title, v.position FROM improvement_checklist_template t
CROSS JOIN (VALUES ('냉장고 온도 기록',1),('재고 발주 확인',2)) v(title,position)
WHERE t.title='주간 운영 개선' ON CONFLICT (template_id, position) DO NOTHING;

INSERT INTO improvement_checklist_assignment (template_id, assignee_member_id, assigned_by, assigned_at)
SELECT t.template_id, staff.member_id, owner.member_id, '2026-07-06 09:05:00'
FROM improvement_checklist_template t JOIN member staff ON staff.login_id='storeflow_staff' JOIN member owner ON owner.login_id='storeflow_owner'
WHERE t.title='주간 운영 개선' AND NOT EXISTS (SELECT 1 FROM improvement_checklist_assignment a WHERE a.template_id=t.template_id AND a.assignee_member_id=staff.member_id);

INSERT INTO improvement_checklist_completion (assignment_id, task_id, completed_by, completed_at)
SELECT a.assignment_id, task.task_id, m.member_id, '2026-07-06 12:00:00'
FROM improvement_checklist_assignment a JOIN improvement_checklist_task task ON task.template_id=a.template_id AND task.position=1
JOIN member m ON m.login_id='storeflow_staff'
ON CONFLICT (assignment_id, task_id) DO NOTHING;

SELECT 'seed-ok' AS result,
       (SELECT count(*) FROM member WHERE login_id LIKE 'storeflow_%') AS members,
       (SELECT count(*) FROM store WHERE join_code IN ('SF1001','SF1002')) AS stores;
