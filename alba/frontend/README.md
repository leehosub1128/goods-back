# 스마트 알바 매니저 모바일 앱
React Native / Expo 앱입니다. 직원과 점주의 근무 관리 및 채팅 화면을 제공합니다.

## 개발 실행
1. Alba 백엔드를 구동합니다.
2. `AlbaApp_front`에서 `npm ci`, `npm start -- --port 8082`를 실행합니다.
3. Android 에뮬레이터에서는 기본 주소 10.0.2.2:8081을 사용합니다. 실기기에서는 `AlbaApp_front/.env.local`의 `EXPO_PUBLIC_API_BASE_URL`을 접근 가능한 백엔드 주소로 설정합니다. 별도 채팅 서버를 쓰면 `EXPO_PUBLIC_WS_BASE_URL`을 추가합니다.

Expo 공개 환경 변수는 앱 번들에 포함됩니다. 여기에는 서버 주소만 입력합니다. 로그인은 실제 백엔드 계정을 사용합니다.
