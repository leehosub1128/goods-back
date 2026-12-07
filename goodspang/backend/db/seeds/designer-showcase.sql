-- Run with psql against the combined GoodsPang commerce/content database.
-- All identifiers below belong to fictional GoodsPang showcase studios, never real users.
\set ON_ERROR_STOP on
\encoding UTF8
BEGIN;
SET LOCAL search_path = pg_temp, public, pg_catalog;
SET LOCAL lock_timeout = '5s';
SELECT pg_advisory_xact_lock(24611, 1201);

CREATE TEMP TABLE studios (n int PRIMARY KEY, slug text UNIQUE, brand text UNIQUE, bio text,
    ink text, paper text, accent text, follows int[]) ON COMMIT DROP;
INSERT INTO studios VALUES
 (1,'tideline','파도선 작업실','바닷가 산책에서 주운 물결과 조개 모양을 느린 곡선으로 옮깁니다.','#163E51','#DAEFEB','#E88752','{2,5,7}'),
 (2,'afterfive','오후다섯시 인쇄소','해 질 무렵 창문에 겹치는 색을 골라 작은 인쇄물처럼 배열합니다.','#6B3344','#F8DFCA','#DD7651','{1,3,5}'),
 (3,'leafnote','잎사귀 채집소','잎맥과 새싹, 들꽃을 관찰하고 종이 오리기처럼 간단한 선으로 기록합니다.','#2F5344','#F0ECDD','#D59A39','{1,4,6}'),
 (4,'orbitroom','궤도 관측실','밤하늘 관측 노트에서 별자리와 궤도를 골라 일상의 물건 위에 그립니다.','#302F58','#E8E6F5','#AB91DD','{1,2,8}'),
 (5,'jazzpress','재즈프레스','레코드의 홈, 베이스의 줄, 건반의 간격에서 반복되는 리듬을 찾습니다.','#243A4A','#F4E9CA','#DE885F','{2,3,6}'),
 (6,'crumbclub','부스러기 공방','갓 구운 빵의 실루엣과 따뜻한 식탁의 색으로 아침 소품을 만듭니다.','#68432C','#F8EDCF','#D8AA66','{1,3}'),
 (7,'trailstamp','산길도장','능선과 이정표, 봉우리에서 주운 장면을 작은 여행 도장처럼 새깁니다.','#384C49','#E5EBDF','#DA865F','{3,4,8}'),
 (8,'playgrid','모눈 놀이터','블록을 쌓고 종이를 접듯 단순한 도형으로 장난감 같은 구성을 만듭니다.','#254963','#E2EAF3','#E38B6B','{1,2,7}');

CREATE TEMP TABLE prints (studio int REFERENCES studios, slot int CHECK(slot BETWEEN 1 AND 3),
    title text UNIQUE, line text, PRIMARY KEY(studio,slot)) ON COMMIT DROP;
-- The 24 drawings are original, self-contained vector paths in a 100 x 100 design space.
INSERT INTO prints VALUES
 (1,1,'썰물의 세 줄','M8 36 Q25 16 47 32 T92 31 M8 52 Q25 32 47 48 T92 47 M8 68 Q25 48 47 64 T92 63'),
 (1,2,'부채조개','M50 82 Q12 66 12 44 Q10 27 25 32 Q28 15 41 23 Q50 6 59 23 Q72 15 75 32 Q91 26 88 44 Q88 65 50 82 Z M26 38 L49 76 M44 30 L50 76 M58 30 L51 76 M74 38 L52 76'),
 (1,3,'수평선 등대','M16 78 Q33 72 49 77 T86 77 M38 69 L43 39 H58 L64 69 Z M40 36 V27 H61 V36 Z M37 27 L51 15 L65 27 M23 34 L13 38 M78 33 L88 38'),
 (2,1,'다섯 시의 창','M19 79 V43 A31 31 0 0 1 81 43 V79 Z M50 16 V79 M21 50 H79 M27 73 L44 56 M54 71 L69 56'),
 (2,2,'겹쳐진 석양','M15 54 A35 35 0 0 1 85 54 Z M23 63 H77 M31 71 H69 M40 79 H60'),
 (2,3,'지붕 사이','M10 69 L34 43 L54 63 L72 40 L91 62 M21 58 V78 H47 M59 53 V78 H84 M63 29 A9 9 0 1 0 45 29'),
 (3,1,'은행잎 한 장','M49 71 Q23 66 11 44 Q23 18 43 27 L50 39 L57 27 Q76 18 89 44 Q75 66 51 71 L54 86 M27 41 L48 65 M73 41 L53 65'),
 (3,2,'새싹의 방향','M50 83 V47 M49 60 Q16 60 18 29 Q45 26 49 60 Z M51 48 Q54 19 84 18 Q83 45 51 48 Z'),
 (3,3,'네 잎 표본','M50 48 C23 45 23 20 38 23 Q50 20 50 36 Q54 16 68 25 C82 36 66 45 52 49 C83 47 83 68 68 70 Q55 73 51 57 Q48 78 33 72 C17 60 32 49 48 50 M51 54 Q55 72 68 84'),
 (4,1,'토성의 고리','M26 54 A25 25 0 1 1 69 67 M15 72 C3 59 70 19 87 31 C99 43 29 84 15 72 Z'),
 (4,2,'밤의 별지도','M18 66 L34 41 L54 51 L74 23 L83 37 M14 65 L18 59 L23 65 L18 71 Z M49 50 L54 44 L59 50 L54 56 Z M69 23 L74 17 L79 23 L74 29 Z'),
 (4,3,'초승달 편지','M68 16 A34 34 0 1 0 82 67 A34 34 0 0 1 68 16 Z M71 41 L75 33 L79 41 L86 44 L79 48 L75 55 L71 48 L65 44 Z'),
 (5,1,'첫 번째 트랙','M50 15 A35 35 0 1 1 49.9 15 Z M50 39 A11 11 0 1 0 50.1 39 Z M24 51 Q24 35 38 28 M63 72 Q76 65 77 49'),
 (5,2,'가벼운 당김음','M32 67 V30 L78 18 V58 M33 40 L77 29 M32 66 C18 62 13 78 24 79 Q34 79 32 66 Z M78 56 C64 52 59 68 70 69 Q80 69 78 56 Z'),
 (5,3,'여섯 건반','M14 28 H86 V73 H14 Z M26 30 V71 M38 30 V71 M50 30 V71 M62 30 V71 M74 30 V71 M27 29 V53 M39 29 V53 M63 29 V53 M75 29 V53'),
 (6,1,'모닝 토스트','M25 76 V49 C8 42 14 21 32 20 H68 C86 21 92 42 75 49 V76 Z M33 57 Q46 47 63 56 M39 64 H58'),
 (6,2,'커피 한 모금','M18 41 H68 V54 Q65 74 45 74 Q23 74 19 55 Z M69 43 Q89 38 82 54 Q79 61 68 60 M15 81 H81 M33 31 Q26 24 34 16 M46 31 Q39 24 47 16'),
 (6,3,'버터 세 조각','M13 55 L32 40 L52 48 L33 64 Z M33 64 V76 L52 60 V48 M13 55 V67 L33 76 M48 38 L66 24 L85 32 L68 47 Z M68 47 V57 L85 43 V32'),
 (7,1,'두 개의 능선','M8 76 L39 26 L55 50 L65 34 L92 76 Z M28 44 L39 48 L45 40 M57 46 L64 51 L70 45'),
 (7,2,'갈림길 표식','M49 83 V16 M24 27 H68 L80 37 L68 47 H24 Z M72 52 H32 L19 61 L32 70 H72 Z'),
 (7,3,'북쪽 나침반','M50 12 A38 38 0 1 1 49.9 12 Z M70 29 L56 58 L30 71 L43 42 Z M43 42 L56 58'),
 (8,1,'접은 종이배','M9 57 H92 L69 78 H30 Z M29 55 L50 21 L71 55 M49 25 V55'),
 (8,2,'쌓아 올린 탑','M19 70 H81 V83 H19 Z M28 50 H71 V66 H28 Z M38 29 H62 V46 H38 Z M42 24 L50 13 L59 24 Z'),
 (8,3,'작은 바람개비','M50 50 L28 17 L55 22 Z M50 50 L84 28 L78 56 Z M50 50 L70 83 L43 77 Z M50 50 L17 70 L22 44 Z M51 57 L59 88');

CREATE FUNCTION pg_temp.svg(w int, h int, body text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
 SELECT 'data:image/svg+xml;base64,' || replace(encode(convert_to(format(
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %s %s" width="%s" height="%s">%s</svg>',w,h,w,h,body),'UTF8'),'base64'),chr(10),'')
$$;
CREATE FUNCTION pg_temp.stroke(line text, color text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
 SELECT format('<path d="%s" fill="none" stroke="%s" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',line,color)
$$;
CREATE TEMP TABLE work ON COMMIT DROP AS
SELECT s.n, s.slug, s.brand, s.bio, s.accent, p.slot, p.title, 'gp-studio-v1-'||s.slug||'-'||p.slot AS ref,
    (ARRAY['폰케이스','의류','액세서리'])[p.slot] AS category,
    p.title || (ARRAY[' 하드 케이스',' 반팔 티셔츠',' 아크릴 키링'])[p.slot] AS product_name,
    (ARRAY[16900,24900,7900])[p.slot] AS price,
    pg_temp.svg(100,100, format('<rect width="100" height="100" rx="50" fill="%s"/>',s.ink)||pg_temp.stroke(p.line,s.paper)) AS avatar,
    pg_temp.svg(720,220, format('<rect width="720" height="220" fill="%s"/><path d="M0 190 Q180 55 360 145 T720 110 V220 H0Z" fill="%s"/><g transform="translate(474 6) scale(2)">%s</g>',s.ink,s.accent,pg_temp.stroke(p.line,s.paper))) AS banner,
    pg_temp.svg(300,300,format('<rect width="300" height="300" fill="%s"/><circle cx="150" cy="147" r="99" fill="%s" opacity=".24"/><g transform="translate(36 32) scale(2.27)">%s</g>',s.paper,s.accent,pg_temp.stroke(p.line,s.ink))) AS proof,
    '/images/studio-shots/'||s.slug||'-'||p.slot||'.jpg' AS mockup
FROM studios s JOIN prints p ON p.studio=s.n;

DO $seed$
DECLARE r record; mid bigint; pid bigint; did bigint; cid bigint; owners int; followers int;
BEGIN
 FOR r IN SELECT * FROM work ORDER BY n,slot LOOP
    IF r.slot=1 THEN
      INSERT INTO member(provider_type,provider_id,email,nickname,name,status,birth_date,token_version,
          designer_bio,profile_image_url,designer_banner_image_url,designer_accent_color,designer_banner_position,
          designer_show_products_section,designer_show_designs_section,created_at,updated_at)
      VALUES ('LOCAL','gp-showcase-v1-'||r.slug,r.slug||'@studios.goodspang.invalid',r.brand||' · 쇼케이스',r.brand,
          'ACTIVE','1900-01-01',0,r.bio||' 굿즈팡이 구성한 쇼케이스 스토어이며 초기 팔로우는 스튜디오 간 예시입니다.',
          r.avatar,r.banner,r.accent,'50% 50%',true,true,now(),now())
      ON CONFLICT (provider_type,provider_id) DO NOTHING;
      SELECT member_id INTO STRICT mid FROM member WHERE provider_type='LOCAL' AND provider_id='gp-showcase-v1-'||r.slug
          AND email=r.slug||'@studios.goodspang.invalid' AND nickname=r.brand||' · 쇼케이스' AND password IS NULL;
    END IF;
    SELECT category_id INTO STRICT cid FROM category WHERE name=r.category AND parent_category_id IS NULL;
    SELECT count(*),min(product_id) INTO owners,pid FROM product
    WHERE hashtags IN ('#쇼케이스 #출시예정 #'||r.ref, '#쇼케이스 #시연상품 #'||r.ref);
    IF owners>1 THEN RAISE EXCEPTION 'Duplicate showcase product: %',r.ref; END IF;
    IF pid IS NULL THEN
      INSERT INTO product(name,description,category_id,base_price,sale_price,status,thumbnail_url,hashtags,created_at,updated_at)
      VALUES(r.product_name,r.brand||'의 ‘'||r.title||'’ 그래픽을 적용한 쇼케이스 상품입니다. 실제 주문은 받지 않습니다.',
          cid,r.price,r.price,'SOLD_OUT',r.mockup,'#쇼케이스 #출시예정 #'||r.ref,now(),now()) RETURNING product_id INTO pid;
    ELSIF NOT EXISTS (SELECT FROM product WHERE product_id=pid AND name=r.product_name
                       AND (status='SOLD_OUT' OR (status='SALE' AND hashtags='#쇼케이스 #시연상품 #'||r.ref))
                       AND category_id=cid AND thumbnail_url=r.mockup) THEN
      RAISE EXCEPTION 'Existing product differs, refusing to reuse: %',r.ref;
    END IF;
    INSERT INTO ai_design_document(ai_design_id,member_id,product_id,latest_version_no,review_status,created_at,updated_at)
      VALUES(r.ref,mid,pid,1,'APPROVED',now(),now()) ON CONFLICT (ai_design_id) DO NOTHING;
    IF NOT EXISTS (SELECT FROM ai_design_document WHERE ai_design_id=r.ref AND member_id=mid AND product_id=pid
                   AND review_status='APPROVED' AND latest_version_no=1) THEN RAISE EXCEPTION 'Document conflict: %',r.ref; END IF;
    INSERT INTO ai_design_version(ai_design_id,version_no,design_json,design_name,design_description,
          preview_image_url,thumbnail_url,mode,goods_type,design_type,product_name,save_type,created_at)
      VALUES(r.ref,1,json_build_object('mode','showcase','title',r.title)::text,r.title,r.bio,
          r.proof,r.proof,'showcase',r.category,'일러스트',r.product_name,'FINAL',now()) ON CONFLICT (ai_design_id,version_no) DO NOTHING;
    INSERT INTO design_draft(member_id,product_id,title,description,ai_design_id,current_version_no,
          preview_image_url,thumbnail_url,save_status,status,visibility_status,last_saved_at,created_at,updated_at)
      VALUES(mid,pid,r.title,r.bio,r.ref,1,r.proof,r.proof,'FINALIZED','COMPLETED','PUBLIC',now(),now(),now())
      ON CONFLICT (ai_design_id) DO NOTHING;
    SELECT design_draft_id INTO STRICT did FROM design_draft WHERE ai_design_id=r.ref AND member_id=mid AND product_id=pid;
    INSERT INTO custom_product(member_id,product_id,design_draft_id,submission_key,preview_image_url,final_image_url,
          design_version_no,detail_description,published_product_id,published_at,final_price,status,created_at,updated_at)
      VALUES(mid,pid,did,r.ref,r.proof,r.mockup,1,r.bio,pid,now(),r.price,'APPROVED',now(),now())
      ON CONFLICT (submission_key) DO NOTHING;
    IF NOT EXISTS (SELECT FROM custom_product WHERE submission_key=r.ref AND member_id=mid AND design_draft_id=did
                   AND published_product_id=pid AND status='APPROVED') THEN RAISE EXCEPTION 'Publication conflict: %',r.ref; END IF;
 END LOOP;
 INSERT INTO designer_follow(follower_member_id,following_member_id,created_at,last_checked_at)
 SELECT a.member_id,b.member_id,now(),now() FROM studios x JOIN studios y ON y.n=ANY(x.follows)
 JOIN member a ON a.provider_type='LOCAL' AND a.provider_id='gp-showcase-v1-'||x.slug
 JOIN member b ON b.provider_type='LOCAL' AND b.provider_id='gp-showcase-v1-'||y.slug
 ON CONFLICT(follower_member_id,following_member_id) DO NOTHING;
 SELECT count(*) INTO followers FROM studios x JOIN studios y ON y.n=ANY(x.follows)
 JOIN member a ON a.provider_type='LOCAL' AND a.provider_id='gp-showcase-v1-'||x.slug
 JOIN member b ON b.provider_type='LOCAL' AND b.provider_id='gp-showcase-v1-'||y.slug
 JOIN designer_follow f ON f.follower_member_id=a.member_id AND f.following_member_id=b.member_id;
 IF followers<>23 OR (SELECT count(*) FROM work w JOIN ai_design_version v ON v.ai_design_id=w.ref
    AND v.version_no=1 AND v.thumbnail_url=w.proof AND v.design_name=w.title)<>24 THEN
   RAISE EXCEPTION 'Showcase verification failed';
 END IF;
 RAISE NOTICE 'Verified: 8 showcase studios, 24 designs with published products, % showcase follows.',followers;
END $seed$;
COMMIT;
