export const characterPrice = 1900;
export const characterPriceLabel = characterPrice.toLocaleString('ko-KR') + '원';
export const characterDesigns = [
    ['potter-bear', '도예가 곰', '작업 앞치마를 두르고 청록색 그릇을 빚는 곰', '도자기 공방 그릇 도예'],
    ['camera-raccoon', '사진가 라쿤', '빈티지 카메라로 순간을 담는 줄무늬 꼬리 라쿤', '너구리 사진 카메라 여행'],
    ['knitting-sheep', '뜨개질하는 양', '산딸기색 줄무늬 목도리를 뜨는 복슬복슬한 양', '뜨개 털실 목도리 겨울'],
    ['skate-turtle', '스케이터 거북이', '헬멧을 쓰고 빨간 스케이트보드에 오른 거북이', '보드 스케이트 운동 스트리트'],
    ['book-owl', '책벌레 부엉이', '책을 쌓아 만든 의자에 앉아 독서하는 부엉이', '올빼미 책 도서관 독서'],
    ['drummer-octopus', '드러머 문어', '두 개의 스틱으로 작은 북을 두드리는 산호색 문어', '드럼 밴드 음악 바다'],
    ['star-mouse', '우주 생쥐', '동그란 우주 헬멧을 쓰고 별을 꼭 안은 생쥐', '우주인 별 은하 탐험'],
    ['fishing-puffin', '낚시꾼 퍼핀', '노란 낚시모자를 쓰고 물고기를 낚은 퍼핀', '바다오리 물고기 바다 낚시'],
    ['ballerina-flamingo', '발레리나 홍학', '하늘색 튀튀를 입고 한 발로 선 분홍빛 홍학', '발레 춤 플라밍고 무용'],
    ['violin-chipmunk', '바이올린 다람쥐', '초록 스카프를 매고 작은 바이올린을 켜는 다람쥐', '현악기 클래식 연주 음악'],
    ['letter-rabbit', '우체부 토끼', '편지를 배달하는 긴 귀 토끼', '편지 우편 편지봉투'],
    ['coffee-otter', '바리스타 수달', '모카포트를 든 앞치마 수달', '커피 카페'],
    ['record-cat', 'DJ 고양이', '한 손으로 레코드를 돌리는 고양이', '디제이 음악 헤드폰'],
    ['stargazer-frog', '별보는 개구리', '망원경으로 밤하늘을 살피는 개구리', '별 천문 우주'],
    ['trail-fox', '등산 여우', '배낭을 메고 산길을 걷는 여우', '하이킹 캠핑 산책'],
    ['baker-duck', '빵 굽는 오리', '따끈한 바게트를 안은 오리', '빵집 베이커리 요리'],
    ['garden-hamster', '데이지 정원사', '작업복을 입고 데이지 화분을 돌보는 햄스터', '햄스터 꽃 식물 정원'],
    ['surf-penguin', '레몬보드 펭귄', '노란 서핑보드를 챙겨 바다로 나서는 펭귄', '여름 바다 서핑 해변'],
    ['sketch-panda', '스케치하는 레서판다', '초록 베레모를 쓰고 스케치북을 펼친 레서판다', '그림 화가 연필 예술'],
    ['cycling-corgi', '자전거 탄 코기', '주황색 자전거를 타고 편지를 전하는 웰시코기', '강아지 우편 편지 라이딩'],
    ['trumpet-elephant', '재즈 코끼리', '금빛 트럼펫을 연주하는 연보라 코끼리', '음악 재즈 연주 악기'],
    ['berry-hedgehog', '딸기 농부 고슴도치', '커다란 딸기를 품에 안은 작은 고슴도치', '과일 베리 농장 수확'],
].map(([slug, title, description, tags]) => ({
    aiDesignId: 'gp-character-' + slug, slug, title, description, tags,
    previewImageUrl: '/images/characters/' + slug + '.png', sourceLabel: '굿즈팡 오리지널',
}));

export const characterLink = item => '/designs/characters/' + encodeURIComponent(item.slug);
