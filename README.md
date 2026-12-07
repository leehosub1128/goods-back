# Portfolio Developer · 개발 프로젝트

네 프로젝트의 소스와 시연 자료를 담았습니다. 프로젝트별로 프런트엔드와 백엔드를 독립적으로 실행할 수 있습니다.

| 프로젝트 | 살펴볼 내용 | 코드와 실행 안내 |
| --- | --- | --- |
| 두리번 | 반경 30m 내 장소에 사진 기록을 모으는 지도 앱과 API | [프론트엔드](duribeon/frontend) · [백엔드](duribeon/backend) · [시연 자료](duribeon/intro) |
| StoreFlow | 점주와 직원의 첫 로그인 역할 선택 및 서버 검증 | [프런트엔드](storeflow/frontend) · [백엔드](storeflow/backend) |
| GoodsPang | 레이어 편집, 상품 미리보기 및 제작 신청 | [프런트엔드](goodspang/frontend) · [백엔드](goodspang/backend) · [운영 사이트](https://goodspang.shop/) |
| 스마트 알바 매니저 | 회원과 매장을 연결하는 고용 관계와 근무 관리 | [프런트엔드](alba/frontend) · [백엔드](alba/backend) |

두리번 시연은 `duribeon/intro`에서 `npm ci` 후 `npm run dev`로 실행합니다. 앱과 서버의 설치 방법, 데이터베이스와 환경변수 설정은 각 폴더의 README에 있습니다. 외부 인증·결제·알림 기능을 연동할 때는 실행자의 서비스 계정에서 발급한 설정값을 사용합니다.
