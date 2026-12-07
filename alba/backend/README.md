# 스마트 알바 매니저 API
Spring Boot 3.4와 MariaDB를 사용하는 근무 관리 백엔드입니다.

## 로컬 실행
JDK 17과 MariaDB에 테스트용 데이터베이스와 사용자 계정을 준비합니다. 앱 계정에는 해당 데이터베이스에서 스키마를 생성·갱신할 권한이 필요합니다. PowerShell에서 다음 값을 설정합니다.

```powershell
$env:ALBA_DB_URL = 'jdbc:mariadb://localhost:3306/capstone'
$env:ALBA_DB_USERNAME = Read-Host 'MariaDB 사용자'
$env:ALBA_DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'MariaDB 비밀번호' -AsSecureString)).Password
$key = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($key)
$rng.Dispose()
$env:ALBA_JWT_SECRET = [Convert]::ToBase64String($key)
cd Albaaa
.\gradlew.bat bootRun
```

8081 포트로 요청할 수 있습니다. JWT 서명 키는 32바이트 이상의 난수로 생성하여 서버 비밀 저장소에 보관합니다. 키가 바뀌면 기존 로그인 토큰은 무효가 됩니다. 기본 채팅은 인메모리 메시지 브로커를 사용합니다. 별도 RabbitMQ 또는 STOMP 릴레이를 활성화하는 환경에서는 `ALBA_RABBIT_USERNAME`, `ALBA_RABBIT_PASSWORD`, `ALBA_STOMP_USERNAME`, `ALBA_STOMP_PASSWORD`를 서버에서 주입합니다.
