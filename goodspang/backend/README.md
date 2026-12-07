# GoodsPang 백엔드

커스텀 굿즈 주문과 디자인 편집 서비스를 지원하는 Spring Boot API입니다. Java 21과 PostgreSQL을 사용합니다.

## 로컬 실행

1. 개인 개발용 PostgreSQL에 빈 데이터베이스 두 개를 만듭니다. 기본 이름은 `goodpang`, `goodpang_content`입니다. 해당 DB 사용자에게 각 데이터베이스의 스키마 생성 권한을 부여합니다.
2. `.env.example`을 `.env`로 복사해 두 DB의 URL과 사용자명·비밀번호를 지정합니다. `JWT_SECRET`에는 로컬에서 새로 생성한 최소 64바이트 길이의 무작위 문자열을 설정합니다. 설정 파일은 Git에서 제외됩니다.
3. `gradlew.bat bootRun`(Windows) 또는 `./gradlew bootRun`을 실행합니다. 기본 포트는 8080입니다.
4. 소셜 로그인, 메일, 결제, AI 기능에는 본인 소유의 개발용 자격 증명을 해당 환경 변수로 설정합니다. 예를 들어 결제 테스트에는 개발용 `TOSS_SECRET_KEY`를 서버에 지정합니다. 관리자 최초 생성은 필요한 경우에만 `APP_ADMIN_BOOTSTRAP_ENABLED=true`와 직접 생성한 16자 이상의 `APP_ADMIN_INITIAL_PASSWORD`를 함께 지정해 실행합니다.

`gradlew.bat bootJar`로 실행용 JAR를 만들 수 있습니다. 전체 통합 테스트에는 개발 DB와 별도의 폐기 가능한 테스트 DB 두 개가 필요합니다. `src/test/resources/application-test.yml`의 `TEST_*` 변수로 접속 정보를 지정합니다. 테스트 프로필의 스키마 정책은 create-drop입니다.
