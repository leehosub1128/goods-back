# GoodsPang 프런트엔드

React와 Fabric.js로 구현한 커스텀 굿즈 제작 플랫폼입니다. 디자인 편집기에서 레이어를 수정하고 상품에 적용한 결과를 미리 볼 수 있습니다.

## 실행

Node.js 22.12 이상에서 아래 명령을 실행합니다.

```shell
npm ci
npm run dev
```

Vite는 개발 중 /api 요청을 localhost:8080의 백엔드로 전달합니다. 회원, 상품 조회 및 주문 기능은 백엔드와 데이터베이스가 필요합니다. 프런트엔드만 빌드하려면 `npm run build`, 테스트하려면 `npm test`를 실행합니다.

결제 위젯을 테스트할 때는 `.env.example`을 `.env.local`로 복사하고 본인 가맹점의 공개용 테스트 클라이언트 키를 `VITE_TOSS_CLIENT_KEY`에 설정합니다. VITE_ 변수는 브라우저 번들에 포함됩니다. 결제 승인 키와 데이터베이스 비밀번호는 백엔드 환경변수로 설정합니다.

[운영 사이트](https://goodspang.shop/)
테스트 결제창 전용 공개 클라이언트 키는 VITE_TOSS_TEST_CLIENT_KEY에 설정합니다.
