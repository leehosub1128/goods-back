// 안산 탐험 퀘스트(포켓몬고의 필드·스페셜 리서치처럼): 실제 장소를 걷고, 기억을 남기며 퀘스트를 채운다.
// 장소 이름은 서버 지점 이름과 같아야 진행이 계산된다. 보상은 동네 생물 친구·도장·발걸음이고 뽑기·유료 아이템은 없다.
import type { CritterId } from './critters';
import type { Category } from './types';

export type QuestState = {
  visited: Set<string>; // 방문(또는 기록)한 장소 이름
  recorded: Set<string>; // 내 기억을 남긴 장소 이름
  categoriesNow: Set<Category>; // 지금 본 장면으로 남긴 유형
  memories: number; // 예전 기억 수
  withNeighbors: number; // '누구와: 이웃·가족·친구'가 붙은 기록 수
  total: number; // 내 기록 수
  greenThisSeason: number; // 이번 계절(가을 9~11월)에 남긴 녹지 기록
};

export type Step = { place?: string; label: string; done: (s: QuestState) => boolean };
export type Quest = {
  id: string; title: string; desc: string; reward: string; steps: Step[];
  critter?: CritterId; points: number; // 보상: 동네 친구와 발걸음
  season?: string; open?: () => boolean; hint?: string; // 계절·날씨 한정
};

const visit = (place: string): Step => ({ place, label: `${place} 방문하기`, done: (s) => s.visited.has(place) });
const record = (place: string, what = '기억 남기기'): Step => ({ place, label: `${place}에서 ${what}`, done: (s) => s.recorded.has(place) });

/** 오늘의 필드 퀘스트: 가볍게 하루 세 가지. */
export const FIELD: Quest[] = [
  { id: 'f-visit', critter: 'cat', points: 150, title: '동네 한 곳 들르기', desc: '지도에 있는 장소 아무 곳이나 40m 안까지 가 봐요.', reward: '첫 걸음 도장', steps: [{ label: '장소 1곳 방문', done: (s) => s.visited.size >= 1 }] },
  { id: 'f-green', critter: 'ladybug', points: 100, title: '초록을 한 장', desc: '나무·풀·공원의 지금 모습을 사진으로 남겨요.', reward: '초록 도장', steps: [{ label: '녹지 사진 1장', done: (s) => s.categoriesNow.has('GREENERY') }] },
  { id: 'f-memory', critter: 'snail', points: 80, title: '예전 기억 나누기', desc: '이 동네에서 예전에 보낸 하루를 한 줄로 남겨요.', reward: '기억 도장', steps: [{ label: '예전 기억 1개', done: (s) => s.memories >= 1 }] },
  { id: 'f-together', critter: 'sparrow', points: 200, title: '함께한 장면', desc: '가족·친구·이웃과 함께한 장면을 남겨요.', reward: '함께 도장', steps: [{ label: '누구와 함께 기록 1개', done: (s) => s.withNeighbors >= 1 }] },
];

/** 스페셜 퀘스트: 안산을 한 바퀴 도는 이야기. 단계마다 장소가 정해져 있다. */
export const SPECIAL: Quest[] = [
  {
    id: 's-danwon', critter: 'bee', points: 300,
    title: '단원 한 바퀴 · 역에서 광장까지',
    desc: '안산역 앞 원곡동에서 출발해 고잔역, 문화예술의전당, 화랑유원지까지 걸어요. 매일 지나는 길에 이웃은 어떤 하루를 남겼을까요?',
    reward: '단원 탐험가 도장',
    steps: [visit('안산역 앞 원곡동'), record('고잔역', '출퇴근길 한 장면 남기기'), record('안산문화예술의전당'), visit('화랑유원지')],
  },
  {
    id: 's-sangnok', points: 250,
    title: '상록 산책 · 폭포에서 샘골까지',
    desc: '노적봉폭포공원에서 성호기념관을 지나 본오동 샘골의 최용신기념관까지. 동네 어른들의 산책길이에요.',
    reward: '상록 탐험가 도장',
    steps: [record('노적봉폭포공원'), visit('성호기념관'), visit('최용신기념관')],
  },
  {
    id: 's-water', points: 200,
    title: '물길 따라 · 호수에서 갈대숲까지',
    desc: '안산호수공원에서 시작해 갈대습지공원까지 물길을 따라가요. 계절마다 달라지는 풍경을 남겨요.',
    reward: '물길 도장',
    steps: [record('안산호수공원', '지금 풍경 남기기'), record('안산갈대습지공원', '지금 풍경 남기기')],
  },
];

const month = () => new Date().getMonth();

/** 계절·날씨 한정: 그때만 열린다. */
export const SEASONAL: Quest[] = [
  { id: 'z-ginkgo', critter: 'ginkgo', points: 100, season: '가을 한정', title: '가을 녹지 한 장', desc: '9~11월에 노랗게 물든 나무를 남겨요.', reward: '가을 도장', open: () => month() >= 8 && month() <= 10, hint: '9~11월에 열려요', steps: [{ label: '가을 녹지 기록 1개', done: (s) => s.greenThisSeason >= 1 }] },
  { id: 'z-dandelion', critter: 'dandelion', points: 150, season: '봄 한정', title: '민들레 홀씨 찾기', desc: '봄 길가의 민들레를 찾아 남겨요.', reward: '봄 도장', open: () => month() >= 2 && month() <= 4, hint: '3~5월에 열려요', steps: [{ label: '봄 녹지 기록 1개', done: () => false }] },
  { id: 'z-rain', critter: 'worm', points: 120, season: '날씨 한정', title: '비 온 다음 날 산책하기', desc: '비가 그친 다음 날 젖은 길을 걸어요.', reward: '비 도장', open: () => false, hint: '비가 그친 다음 날 열려요(날씨 연동 예정)', steps: [{ label: '비 온 다음 날 기록 1개', done: () => false }] },
];

export const ALL_QUESTS = () => [...FIELD, ...SPECIAL, ...SEASONAL];

export const progressOf = (q: Quest, s: QuestState) => q.steps.filter((st) => st.done(s)).length;
export const isDone = (q: Quest, s: QuestState) => progressOf(q, s) === q.steps.length;
/** 진행 중인 스페셜 퀘스트의 다음 단계 */
export function nextStep(s: QuestState): { quest: Quest; step: Step } | undefined {
  for (const q of SPECIAL) {
    const step = q.steps.find((st) => !st.done(s));
    if (step) return { quest: q, step };
  }
}
