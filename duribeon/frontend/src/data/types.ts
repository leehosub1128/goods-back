// 장소 하나에 기록 여러 건. 서버 API 설계가 끝나면 응답 타입을 여기에 맞춘다.
export type PhotoSrc = string | number | { uri: string; headers?: Record<string, string> }; // 로컬 파일, require(), 서버 사진
export type Visibility = 'public' | 'friends' | 'private';
export type ObservedKind = 'now' | 'memory';

export type Category = 'STREET' | 'BUILDING' | 'ART' | 'GREENERY' | 'FACILITY';

/** 수집 도감 5종(서버 발견 유형과 같다). 관광지만이 아니라 일상 공간도 모은다. */
export const CATEGORIES: { key: Category; label: string; desc: string; tint: string }[] = [
  { key: 'STREET', label: '거리 풍경', desc: '골목, 길, 간판, 계단', tint: '#E8D3B8' },
  { key: 'BUILDING', label: '건축물', desc: '오래된 건물, 집, 가게의 얼굴', tint: '#F2C9B5' },
  { key: 'ART', label: '벽화·공공미술', desc: '벽화, 조형물, 공공미술', tint: '#EAD7DC' },
  { key: 'GREENERY', label: '녹지', desc: '나무, 화단, 공원, 계절', tint: '#C9D6B4' },
  { key: 'FACILITY', label: '공공시설', desc: '벤치, 쉼터, 안내판, 정류장', tint: '#D5DCC9' },
];

export const categoryOf = (k?: Category | null) => CATEGORIES.find((c) => c.key === k) ?? CATEGORIES[3];

export type Place = {
  id: string;
  no: number; // 도감 번호
  name: string;
  category: Category;
  description?: string;
  dong: string; // 구역(동네) 이름
  lat: number;
  lng: number;
};

export type PlaceSummary = Place & {
  recordCount: number; // 보는 사람이 볼 수 있는 기록 수
  foundByMe: boolean; // 내가 기록을 남긴 장소(도감에 담김)
  status?: 'UNVISITED' | 'VISITED' | 'RECORDED'; // 나의 방문 상태(서버)
  authorCount: number;
  coverPhoto?: PhotoSrc;
  distanceM?: number;
  kind?: string; // 공공데이터 종류(근린공원·관광지·문화시설…), 주민이 만든 장소는 없음
  sources?: { source: 'PARK' | 'TOUR' | string; sourceName: string; address?: string | null; category?: string | null; facilities?: string | null; image?: string | null; sourceUpdated?: string | null }[]; // 공공데이터 출처(공원·관광)
};

export type DuriRecord = {
  id: string;
  placeId: string;
  mine: boolean;
  likeCount: number;
  likedByMe: boolean;
  authorNick: string;
  photo?: PhotoSrc; // 영상은 첫 장면
  videoPath?: string;
  story: string;
  withWhom?: string; // 누구와
  why?: string; // 왜
  category?: Category;
  observedOn?: string; // YYYY-MM-DD
  observedKind: ObservedKind;
  observedYear: number;
  visibility: Visibility;
  createdAt: string;
};

export type NewRecord = {
  roomIds?: number[];
  placeId: string; // 기록할 지점
  photoUri?: string;
  category: Category;
  story: string;
  withWhom?: string;
  why?: string;
  observedKind: ObservedKind;
  observedYear: number;
  visibility: Visibility;
};

export type User = { id: string; nick: string; email: string; loginId?: string; realName?: string; phoneNumber?: string };

/** 시기 조각: 저장하지 않고 공개 기록의 관찰 연도로 계산한다. */
export const ERAS = [
  { key: '1990s', label: '아주 예전', from: 0, to: 2009 }, // 연대 대신 생활 말로 부른다
  { key: '2010s', label: '몇 해 전', from: 2010, to: 2019 },
  { key: 'now', label: '요즘', from: 2020, to: 9999 },
] as const;

export const eraOf = (year: number) => ERAS.find((e) => year >= e.from && year <= e.to);

export const WITH_WHOM = ['혼자', '가족', '친구', '이웃'] as const;
export const WHY = ['산책', '장보기', '등하교', '놀이', '쉬기'] as const;
