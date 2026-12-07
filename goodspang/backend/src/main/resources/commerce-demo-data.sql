-- DB presentation sample data.
-- Korean text is written with PostgreSQL Unicode escape strings (U&'\XXXX')
-- so the file stays ASCII-safe while inserted data is stored as Korean.

DELETE FROM order_item WHERE order_item_id BETWEEN 930001 AND 930005;
DELETE FROM orders WHERE order_id BETWEEN 920001 AND 920004;
DELETE FROM product WHERE product_id BETWEEN 910001 AND 910004;
DELETE FROM member WHERE member_id BETWEEN 900001 AND 900004;

INSERT INTO member (
    member_id,
    provider_id,
    provider_type,
    email,
    password,
    nickname,
    name,
    phone,
    birth_date,
    profile_image_url,
    status,
    created_at,
    updated_at
) VALUES
    (900001, 'demo_local_001', 'LOCAL',  'minsu.demo@goodsboys.local',   NULL, U&'\BBFC\C218',     U&'\AE40\BBFC\C218',     '010-1111-2222', DATE '1998-03-15', NULL, 'ACTIVE',  TIMESTAMP '2026-05-01 09:00:00', TIMESTAMP '2026-05-20 13:10:00'),
    (900002, 'demo_google_002', 'GOOGLE', 'seoyeon.demo@goodsboys.local', NULL, U&'\C11C\C5F0',     U&'\C774\C11C\C5F0',     '010-2222-3333', DATE '1997-07-21', NULL, 'ACTIVE',  TIMESTAMP '2026-05-02 10:20:00', TIMESTAMP '2026-05-22 11:05:00'),
    (900003, 'demo_kakao_003',  'KAKAO',  'jihun.demo@goodsboys.local',   NULL, U&'\C9C0\D6C8',     U&'\BC15\C9C0\D6C8',     '010-3333-4444', DATE '1999-11-04', NULL, 'PENDING', TIMESTAMP '2026-05-03 08:45:00', TIMESTAMP '2026-05-23 15:00:00'),
    (900004, 'demo_local_004',  'LOCAL',  'yujin.demo@goodsboys.local',   NULL, U&'\C720\C9C4',     U&'\CD5C\C720\C9C4',     '010-4444-5555', DATE '1996-01-30', NULL, 'ACTIVE',  TIMESTAMP '2026-05-04 12:00:00', TIMESTAMP '2026-05-24 17:30:00')
;

INSERT INTO product (
    product_id,
    name,
    description,
    category_id,
    base_price,
    sale_price,
    status,
    thumbnail_url,
    created_at,
    updated_at
) VALUES
    (910001, U&'\AE30\BCF8 \BC18\D314 \D2F0\C154\CE20', U&'\BA74 \C18C\C7AC \B77C\C6B4\B4DC\B125 \CEE4\C2A4\D140 \D2F0\C154\CE20', NULL, 25000.00, 19900.00, 'SALE', '/demo/products/basic-tshirt.jpg', TIMESTAMP '2026-04-20 09:00:00', TIMESTAMP '2026-05-20 10:00:00'),
    (910002, U&'\D6C4\B4DC\D2F0',                       U&'\AE30\BAA8 \C548\AC10 \CEE4\C2A4\D140 \D6C4\B4DC\D2F0',                    NULL, 49000.00, 39000.00, 'SALE', '/demo/products/hoodie.jpg',       TIMESTAMP '2026-04-22 09:00:00', TIMESTAMP '2026-05-18 10:00:00'),
    (910003, U&'\BA38\ADF8\CEF5',                       U&'\B85C\ACE0 \C778\C1C4\AC00 \AC00\B2A5\D55C \C138\B77C\BBF9 \BA38\ADF8\CEF5', NULL, 15000.00, 12000.00, 'SALE', '/demo/products/mug.jpg',          TIMESTAMP '2026-04-25 09:00:00', TIMESTAMP '2026-05-19 10:00:00'),
    (910004, U&'\C5D0\CF54\BC31',                       U&'\CE94\BC84\C2A4 \C18C\C7AC \CEE4\C2A4\D140 \C5D0\CF54\BC31',              NULL, 22000.00, 18000.00, 'SALE', '/demo/products/eco-bag.jpg',      TIMESTAMP '2026-04-27 09:00:00', TIMESTAMP '2026-05-21 10:00:00')
;

INSERT INTO orders (
    order_id,
    member_id,
    order_number,
    total_price,
    order_status,
    receiver_name,
    receiver_phone,
    postal_code,
    address1,
    address2,
    request_message,
    ordered_at,
    updated_at
) VALUES
    (920001, 900001, 'DEMO-ORD-20260520-0001', 58900.00, 'PAID',     U&'\AE40\BBFC\C218', '010-1111-2222', '06236', U&'\C11C\C6B8\D2B9\BCC4\C2DC \AC15\B0A8\AD6C \AD7F\C988\B85C 1',  U&'101\D638', U&'\BB38 \C55E\C5D0 \B193\C544\C8FC\C138\C694', TIMESTAMP '2026-05-20 10:15:00', TIMESTAMP '2026-05-20 10:16:00'),
    (920002, 900002, 'DEMO-ORD-20260521-0002', 39000.00, 'SHIPPED',  U&'\C774\C11C\C5F0', '010-2222-3333', '04524', U&'\C11C\C6B8\D2B9\BCC4\C2DC \C911\AD6C \C81C\C791\B85C 22',      U&'202\D638', NULL,                                                 TIMESTAMP '2026-05-21 14:20:00', TIMESTAMP '2026-05-22 09:30:00'),
    (920003, 900001, 'DEMO-ORD-20260522-0003', 12000.00, 'PAID',     U&'\AE40\BBFC\C218', '010-1111-2222', '06236', U&'\C11C\C6B8\D2B9\BCC4\C2DC \AC15\B0A8\AD6C \AD7F\C988\B85C 1',  U&'101\D638', NULL,                                                 TIMESTAMP '2026-05-22 09:05:00', TIMESTAMP '2026-05-22 09:06:00'),
    (920004, 900004, 'DEMO-ORD-20260523-0004', 18000.00, 'CANCELED', U&'\CD5C\C720\C9C4', '010-4444-5555', '07852', U&'\C11C\C6B8\D2B9\BCC4\C2DC \AC15\C11C\AD6C \D3EC\C7A5\B85C 44', U&'303\D638', U&'\C8FC\BB38 \CDE8\C18C \C694\CCAD',                 TIMESTAMP '2026-05-23 18:30:00', TIMESTAMP '2026-05-23 19:00:00')
;

INSERT INTO order_item (
    order_item_id,
    order_id,
    product_id,
    custom_product_id,
    product_name_snapshot,
    option_summary_json,
    quantity,
    unit_price,
    total_price,
    created_at
) VALUES
    (930001, 920001, 910001, NULL, U&'\AE30\BCF8 \BC18\D314 \D2F0\C154\CE20', U&'{"\C0C9\C0C1":"\D770\C0C9","\C0AC\C774\C988":"L"}', 1, 19900.00, 19900.00, TIMESTAMP '2026-05-20 10:15:10'),
    (930002, 920001, 910003, NULL, U&'\BA38\ADF8\CEF5',                       U&'{"\C778\C1C4":"\B85C\ACE0"}',                         2, 12000.00, 24000.00, TIMESTAMP '2026-05-20 10:15:20'),
    (930003, 920002, 910002, NULL, U&'\D6C4\B4DC\D2F0',                       U&'{"\C0C9\C0C1":"\AC80\C815","\C0AC\C774\C988":"M"}', 1, 39000.00, 39000.00, TIMESTAMP '2026-05-21 14:20:10'),
    (930004, 920003, 910003, NULL, U&'\BA38\ADF8\CEF5',                       U&'{"\C778\C1C4":"\C0AC\C9C4"}',                         1, 12000.00, 12000.00, TIMESTAMP '2026-05-22 09:05:10'),
    (930005, 920004, 910004, NULL, U&'\C5D0\CF54\BC31',                       U&'{"\C0C9\C0C1":"\B0B4\CD94\B7F4"}',                    1, 18000.00, 18000.00, TIMESTAMP '2026-05-23 18:30:10')
;

SELECT setval(pg_get_serial_sequence('member', 'member_id'), GREATEST((SELECT MAX(member_id) FROM member), 1), true);
SELECT setval(pg_get_serial_sequence('product', 'product_id'), GREATEST((SELECT MAX(product_id) FROM product), 1), true);
SELECT setval(pg_get_serial_sequence('orders', 'order_id'), GREATEST((SELECT MAX(order_id) FROM orders), 1), true);
SELECT setval(pg_get_serial_sequence('order_item', 'order_item_id'), GREATEST((SELECT MAX(order_item_id) FROM order_item), 1), true);
