# 두리번 모바일 앱

동네 지도에서 장소를 찾고 같은 장소에 남긴 사진과 영상을 시간순으로 보는 React Native 앱입니다. Expo Router로 화면을 연결하고 MapLibre로 지도를 표시합니다. 기록을 그룹에 공유하거나 관심 장소를 기기에 저장할 수 있습니다.

## 로컬 실행

1. [두리번 백엔드](../backend)의 안내에 따라 API 서버를 실행합니다. 기본 주소는 `http://localhost:8080`입니다.
2. 이 디렉터리에서 `npm ci`로 의존성을 설치합니다.
3. `npm start`를 실행한 뒤 사용 중인 Expo SDK와 호환되는 기기나 시뮬레이터에서 앱을 엽니다. 웹에서 시작 화면을 보려면 `npm run web`을 실행합니다.

iOS 시뮬레이터와 PC 브라우저는 기본 API 주소를 사용할 수 있습니다. Android 에뮬레이터나 USB로 연결한 Android 기기는 `adb reverse tcp:8080 tcp:8080`을 먼저 실행합니다. 무선으로 연결한 실기기는 `.env.example`을 `.env.local`로 복사한 뒤 기기에서 접근할 수 있는 개발 서버 주소를 `EXPO_PUBLIC_API_URL`에 지정하고 Expo를 다시 시작합니다.

지도는 네이티브 MapLibre를 포함한 빌드에서 네이티브 모듈로 표시됩니다. Expo Go에서는 WebView에서 MapLibre GL JS를 사용합니다. 지도 타일과 WebView 지도 라이브러리를 불러오려면 인터넷 연결이 필요합니다. 소셜 로그인 공급자 자격 증명은 백엔드에서 설정합니다.

## 확인 명령

```sh
npm test
npm run typecheck
npx expo export --platform android
```

온보딩의 예시 이미지에는 앱의 도감 일러스트를 사용했습니다. 사용자가 새로 남기는 기록은 연결한 백엔드로 전송됩니다. 글꼴 배포 조건은 [Pretendard 라이선스](assets/fonts/OFL.txt)에 있습니다.
