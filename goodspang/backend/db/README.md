# 스키마 배포 및 테스트

운영은 `spring.jpa.hibernate.ddl-auto=validate`로 실행한다. 두 JPA 설정이 이 값을 공유하며 더 이상 `update`를 강제하지 않는다.

## 기존 설치 업그레이드

1. commerce/content DB를 각각 백업하고 복구 가능한지 확인한다.
2. 쓰기 트래픽을 중지한 배포 창에서 각 DB에 해당 SQL을 적용한다. 이 SQL은 기존 서비스 스키마가 있는 설치의 **추가 마이그레이션**이며 빈 DB 초기화 스크립트가 아니다.
3. `psql "$COMMERCE_DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/commerce/V20261007__community_and_customization.sql`
4. `psql "$CONTENT_DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/content/V20261007__design_variants.sql`
5. commerce DB에 디자인·주문 스냅샷 추가 SQL을 적용한다: `psql "$COMMERCE_DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f docs/migrations/2026-10-08-commerce-design-snapshot.sql`
6. commerce DB에 가상계좌 필드를 추가한다: `psql "$COMMERCE_DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f docs/migrations/2026-10-08-virtual-account-webhook.sql`
7. commerce DB에 가입 동의 기록 컬럼을 추가한다: `psql "$COMMERCE_DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/commerce/V20261028__signup_consent.sql`. 기존 회원의 동의는 NULL로 보존한다. 새 프런트와 백엔드를 같은 배포 창에서 반영해야 하며, 이전 프런트는 동의 필드를 보내지 않아 신규 가입이 거부된다.
8. `prod` 프로필로 기동해 스키마 검증, 로그인, 버전 저장, 상품 신청을 점검한 뒤 트래픽을 재개한다.

기존 신청·주문의 스냅샷은 NULL로 유지되며 과거 디자인을 임의로 복원하지 않는다. 기존 READY 가상계좌 결제에는 웹훅 검증용 secret이 없으므로 별도 대사가 필요하다. 자세한 절차는 `docs/operations/virtual-account-webhook.md`를 참고한다. 2026-10-15 소스 통합 작업에서는 위 SQL을 원격 DB에 실행하지 않았으며 서버 배포도 수행하지 않았다.

SQL은 각 DB에서 트랜잭션으로 실행하고 재실행 가능하다. 서로 다른 DB 사이에는 분산 트랜잭션이 없으므로 양쪽 적용 완료 후 배포한다. 실패하면 `ON_ERROR_STOP` 오류를 해결하고 다시 실행한다. 롤백 시 신규 컬럼/테이블을 삭제하지 말고 이전 애플리케이션으로 복귀한다.

기존 변형 이름 NULL은 기본 변형으로 읽는다. 기존 승인 상품은 공개 상품 ID 매핑이 없으므로 소급 알림을 만들지 않는다. 신규 승인부터 상품 ID와 공개 시각을 보존한다.

## 테스트

### AI 디자인 심사 상태 업그레이드 (2026-11-05)

기존 content DB에 `review_status`가 없거나 NULL인 경우, 백업 후
`psql "$CONTENT_DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/content/V20261105__design_review_status.sql`
을 적용하고 백엔드를 재시작한다. 기존 디자인은 삭제하지 않으며 미지정 상태만 PENDING으로 채운다.
APPROVED/REJECTED는 보존한다. 미심사 디자인은 관리자가 승인하기 전 공개 목록에 나오지 않는다.
이 SQL은 재실행 가능하며 commerce DB에는 적용하지 않는다.

Java 21, PostgreSQL, Node.js 22.22.2 이상을 사용한다. `.gitlab-ci.yml`은 임시 PostgreSQL 서비스에 두 테스트 DB를 만들고 전체 통합 테스트를 실행한다.

로컬 테스트는 기본 `127.0.0.1:55439`의 `goodsboys_test_commerce`, `goodsboys_test_content`만 사용한다. 사용자/암호 기본값은 `goodsboys_test`이다. 필요한 경우 `TEST_COMMERCE_URL`, `TEST_CONTENT_URL`, `TEST_DB_USER`, `TEST_DB_PASSWORD`로 변경한다. **테스트는 create-drop이므로 개발/운영 DB URL을 지정하면 안 된다.**

`./gradlew compileJava test`

테스트 부팅 가드는 데이터소스 생성 전에 DB 이름이 각각 `goodsboys_test_commerce`, `goodsboys_test_content`인지 검사한다. 호스트/포트는 변경 가능하지만 이름은 고정이다. 운영용 `SPRING_DATASOURCE_*` 환경변수가 테스트 설정을 덮으면 테스트가 즉시 중단된다.

## 집계·신고 정책

### 팔로워 차단·계정 제재 (2026-11-06)

백업 후 commerce DB에 `db/migrations/commerce/V20261106__member_blocks.sql`과
`db/migrations/commerce/V20261106__account_moderation.sql`을 순서대로 적용하고 서버를 재시작한다.
기존 데이터를 지우지 않는 테이블 추가이며 content DB에는 적용하지 않는다.
차단은 양방향 팔로우를 해제하고 재팔로우를 막는다. 공개 화면 열람까지 차단하지 않으며 해제해도 팔로우는 복원되지 않는다.
관리자 신고 관리에서 정지(INACTIVE), 정지 해제(ACTIVE), 강제 탈퇴(WITHDRAWN)를 처리한다.
강제 탈퇴는 물리 삭제가 아니며 주문·신고 자료를 보존한다. 관리자와 본인은 제재할 수 없고 탈퇴 계정은 복구하지 않는다.
계정 제재는 처리 완료 상태와 메모가 필수이며 별도 account_moderation 이력에 남는다.
JWT의 기존 토큰도 매 요청의 계정 상태 검사에 따라 제한되고 정지·탈퇴 계정의 디자이너 스토어는 공개되지 않는다.

- 조회/클릭은 이벤트 횟수이며 고유 방문자 수가 아니다. 본인 조회는 제외한다. 방문자 ID/IP/원본 이벤트는 DB에 저장하지 않는다.
- 일별 집계는 한국 시간 기준, 90일 보존하고 매일 정리한다. 팔로우 전환은 실제 새 팔로우 행이 생성된 경우만 집계한다. 해제 후 재팔로우는 새 전환이다.
- `/designer-analytics/my`는 JWT 본인의 집계만 반환한다. 클라이언트에서 FOLLOW 수치를 만들 수 없다.
- 동일 사용자의 동일 대상 신고는 상태와 무관하게 한 건만 허용한다. 자기 디자인/소개글/신규 매핑 상품은 신고할 수 없다. 기존 기본 상품에는 창작자 정보가 없어 자기 신고 판단을 적용할 수 없다.
- 신고 상태 변경에는 처리 메모와 낙관적 버전이 필요하다. 상태 변경만으로 콘텐츠를 삭제하지 않는다.
- 소개글은 HTML을 허용하지 않는 텍스트이다. 업로드는 크기·MIME·파일 시그니처를 검사한다. 시그니처 검사는 악성코드 검사나 이미지 전체 디코딩을 대체하지 않는다.
- 앱의 메모리 요청 제한은 단일 인스턴스 보호용이다. 다중 인스턴스 운영 시 로드밸런서/API 게이트웨이에 공통 요청 제한을 설정해야 한다. 신뢰 프록시 검증 없이 전달 IP 헤더를 활성화하지 않는다.
