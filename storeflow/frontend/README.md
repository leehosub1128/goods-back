# StoreFlow 모바일 · 웹

React Native, Expo와 TypeScript로 구현한 매장 운영 클라이언트입니다. 개발 브랜치의 소스 스냅샷입니다.

## 실행

1. Node.js 24와 npm을 설치하고 StoreFlow 백엔드를 실행합니다.
2. .env.example을 .env.local로 복사합니다. 웹은 http://localhost:8080, Android 에뮬레이터는 http://10.0.2.2:8080, 실기기는 개발 PC의 LAN 주소를 사용하세요. EXPO_PUBLIC_API_URL은 앱에 표시되는 공개 서버 주소입니다. 비밀 키는 백엔드에 설정합니다.
3. npm ci 후 npm run web 또는 npm start로 실행합니다.

npm run typecheck와 npm test로 검증합니다. 운영 서명 키는 배포 계정에서 별도로 설정합니다.
