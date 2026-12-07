// 두리번 디자인 규칙(스토리 프로토타입에서 뽑은 토큰). 차분한 동네 기록 앱: 크림 바탕, 와인 하나로 무게, 라임은 "새 이야기" 신호에만.
import { Easing } from 'react-native-reanimated';

export const C = {
  cream: '#FBF4EE', // 모든 화면 바탕
  wine: '#60111A', // 주 버튼, 핀, 선택, 강조 숫자, 두리
  wineDeep: '#3A0A11',
  wineTint: 'rgba(96,17,26,0.07)', // 보조 버튼, 태그, 세그먼트 트랙
  lime: '#C5E64A', // 기록 수 배지, 진행 막대, 체크. 위 글자는 항상 wine
  ink: '#2A0B10', // 본문
  inkSub: '#7A5B5E', // 메타
  inkMute: '#A8918F', // 힌트·잠긴 칸에만 (2.7:1)
  line: 'rgba(96,17,26,0.10)',
  surface: '#FFFFFF', // 카드, 입력칸
  danger: '#B3261E',
  avatar: ['#E9D8CF', '#DCE5C2', '#E6D3DA', '#D9DCE4'] as const, // 이웃 아바타 바탕
} as const;

/** Pretendard 500/600/700만 쓴다. */
export const F = {
  medium: 'Pretendard-Medium',
  semibold: 'Pretendard-SemiBold',
  bold: 'Pretendard-Bold',
  heavy: 'Pretendard-Bold', // 브랜드 컴포넌트 호환
} as const;

const base = { letterSpacing: -0.3, color: C.ink } as const;

export const T = {
  display: { ...base, fontFamily: F.bold, fontSize: 30, lineHeight: 39, letterSpacing: -1 },
  stat: { ...base, fontFamily: F.bold, fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  section: { ...base, fontFamily: F.bold, fontSize: 17, lineHeight: 24 },
  recordLine: { ...base, fontFamily: F.semibold, fontSize: 16, lineHeight: 24 },
  button: { ...base, fontFamily: F.semibold, fontSize: 16 },
  cardTitle: { ...base, fontFamily: F.semibold, fontSize: 15, lineHeight: 21 },
  body: { ...base, fontFamily: F.medium, fontSize: 15, lineHeight: 24 },
  meta: { ...base, fontFamily: F.medium, fontSize: 13, lineHeight: 19, color: C.inkSub },
  tag: { ...base, fontFamily: F.semibold, fontSize: 12 },
  kicker: { ...base, fontFamily: F.semibold, fontSize: 13, lineHeight: 19, color: C.inkSub },
} as const;

export const R = { sm: 10, md: 14, glass: 16, card: 20, pill: 999 } as const;

/** 화면 여백: 좌우 20, 상단 바는 안전 영역 아래 12, 하단 고정 영역은 바닥에서 34. */
export const LAYOUT = { side: 20, topGap: 12, bottom: 34 } as const;

export const shadowCard = { boxShadow: '0 1px 2px rgba(60,10,16,0.04), 0 8px 24px rgba(60,10,16,0.06)' } as const;
export const shadowPrimary = { boxShadow: '0 8px 20px rgba(96,17,26,0.28)' } as const;

/** 기본 이징 cubic-bezier(.23,1,.32,1) */
export const EASE = Easing.bezier(0.23, 1, 0.32, 1);

export const no = (n: number) => `No.${String(n).padStart(3, '0')}`;
