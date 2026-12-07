# StoreFlow 백엔드

Java 21, Spring Boot, JPA 기반의 매장 운영 API입니다. 소셜 로그인과 최초 역할 선택을 구현한 브랜치에서 만든 소스 스냅샷입니다.

## 로컬 실행

JDK 21 설치 후 루트에서 최초 한 번 java scripts/LocalSecrets.java를 실행하세요. 무작위 JWT·VAPID·로컬 DB 자격 증명이 Git에서 제외된 .env.local에 저장됩니다. 기존 파일이 있으면 덮어쓰지 않습니다. 로컬 기본 DB는 H2이며 data 폴더에 저장됩니다.

Windows는 .\\gradlew.bat bootRun, macOS·Linux는 bash gradlew bootRun으로 실행합니다. 기본 포트는 8080입니다. 단위·통합 테스트는 .\\gradlew.bat test 또는 bash gradlew test로 실행합니다.

## 외부 연동

Google·Kakao 로그인, 이메일 발송, AI, OCR에는 .env.example의 제공처별 변수를 .env.local 또는 배포 환경에 설정하세요. 운영에서는 PostgreSQL 접속 정보와 별도의 JWT 및 VAPID 키 쌍을 배포 환경의 비밀 저장소에서 주입하세요. 기존 푸시 구독은 VAPID 키를 바꾸면 새 키로 재등록해야 합니다.
