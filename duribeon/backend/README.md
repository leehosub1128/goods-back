# 두리번 백엔드

여러 사람이 가까운 장소에 남긴 사진과 이야기를 지도 핀으로 모으는 Spring Boot API입니다. 장소 등록 시 반경 30m 안에 있는 가장 가까운 장소를 재사용합니다. 사진과 관찰 기록은 작성자별로 보관합니다.

## 로컬 미리보기

JDK 21에서 다음 명령을 실행하세요. 데모 프로필은 임시 H2 데이터베이스와 프로세스 전용 서명 키를 사용합니다. 서비스는 `http://localhost:8080`에서 열리며 종료하면 미리보기 데이터가 사라집니다.

```powershell
.\gradlew.bat bootRun --args="--spring.profiles.active=demo"
```

macOS와 Linux에서는 `sh gradlew bootRun --args='--spring.profiles.active=demo'`로 실행합니다. 브라우저에서 [서버 상태](http://localhost:8080/health)와 [API 문서](http://localhost:8080/swagger-ui/index.html)를 확인할 수 있습니다. 회원가입의 인증 메일을 실제로 보내려면 아래 메일 설정이 필요합니다.

## PostgreSQL로 실행

1. JDK 21, Docker Compose를 준비합니다. 이 공개본에는 장소 카탈로그와 스키마를 처음부터 구성하는 마이그레이션이 들어 있습니다. 새 데이터베이스와 볼륨을 사용하세요.
2. `.env.example`을 `.env`로 복사하고 `DB_PASSWORD`를 새 비밀번호로, `JWT_SECRET`을 무작위 64바이트 이상의 문자열로 채웁니다. `.env`는 Git에서 제외됩니다.
3. `docker compose up -d postgres`로 데이터베이스를 시작한 뒤 `.\gradlew.bat bootRun` 또는 `sh gradlew bootRun`을 실행합니다. 기본 DB 포트는 `127.0.0.1:55432`, API 포트는 `8080`입니다.

외부 기능을 사용할 때는 해당 서비스에서 발급한 값을 환경변수로 지정합니다.

| 기능 | 설정 |
| --- | --- |
| 가입·비밀번호 재설정 메일 | `GMAIL_USERNAME`, `GMAIL_APP_PASSWORD` |
| 소셜 로그인 | `OAUTH_BASE_URL`과 제공자별 클라이언트 설정. Google·Kakao에 `/auth/oauth/{provider}/callback`을 등록합니다. |
| AI 경로 추천 | `AIPLUS_BASE_URL`, `AIPLUS_API_KEY`. 연결 전에는 통계 점수로 추천합니다. |
| 공공 장소 갱신·사진 분석·미디어 보관 | `DATA_GO_KR_SERVICE_KEY`, `GEMINI_API_KEY`, `CLOUDINARY_*`를 각 기능에 맞게 지정합니다. |

## 테스트

`.\gradlew.bat test bootJar` 또는 `sh gradlew test bootJar`를 실행합니다. 테스트는 H2에서 계정을 생성하고 모의 메일 발송과 로컬 HTTP 서버로 외부 연동을 검증합니다. 동영상 처리에는 FFmpeg가 필요합니다. 실행 파일이 PATH에 없으면 `FFMPEG_PATH`로 지정하세요.

장소가 한 핀에 모이는 흐름은 [ExplorationService](src/main/java/com/duribeon/service/ExplorationService.java)와 [DemoFlowTest](src/test/java/com/duribeon/DemoFlowTest.java)의 `twoResidentsShareOnePin`에서 확인할 수 있습니다. 공개본에는 운영 계정·사진 데이터를 싣지 않았으며, 동영상 테스트는 단색 프레임과 무음 트랙으로 생성한 파일을 사용합니다.

