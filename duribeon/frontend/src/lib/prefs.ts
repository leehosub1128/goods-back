// 이 기기에 두는 탐험 설정: 내 동네(여러 곳), 관심 있는 동네 모습, 선택 동의, 프롤로그를 봤는지.
// 서버 가입 칸에 없는 것들이라 기기에 둔다(추천 코스·지도 기준에 쓴다).
// 내 동네는 여러 곳을 둘 수 있다(사는 곳, 일하는 곳, 자란 곳…). home은 지금 보고 있는 동네이고, 화면들은 home만 읽으면 된다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAccountChange, userKey } from '@/lib/userKey';
import { create } from 'zustand';

import type { Category } from '@/data/types';

export type Home = { id?: string; dong: string; lat: number; lng: number; radiusM: number };
type Prefs = {
  home?: Home; // 지금 보고 있는 내 동네(homes 가운데 하나)
  homes: Home[];
  interests: Category[];
  shareToCommunity: boolean; // 공동 지도에 기록 공유(선택)
  agencyStats: boolean; // 기관용 익명 집계(선택)
  prologueSeen: boolean;
  play: boolean; // 탐험 놀이(퀘스트·숨은 친구·동네 조각): 덧붙이는 기능이라 기본은 꺼 두고 설정에서 켠다
};
const KEY = 'duribeon.prefs.v1';
const INIT: Prefs = { homes: [], interests: [], shareToCommunity: true, agencyStats: false, prologueSeen: false, play: false };
const withId = (h: Home): Home => ({ ...h, id: h.id ?? `${h.lat.toFixed(4)},${h.lng.toFixed(4)}` });

type Actions = {
  loaded: boolean;
  load: () => Promise<void>;
  set: (p: Partial<Prefs>) => Promise<void>;
  /** 동네를 더하고 그 동네를 본다(같은 자리면 이름만 바꾼다) */
  addHome: (h: Home) => Promise<void>;
  pickHome: (id: string) => Promise<void>;
  removeHome: (id: string) => Promise<void>;
};

export const usePrefs = create<Prefs & Actions>((set, get) => ({
  ...INIT,
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    const raw = await AsyncStorage.getItem(userKey(KEY));
    const saved = (raw ? JSON.parse(raw) : {}) as Partial<Prefs>;
    // 예전에는 동네가 하나(home)뿐이었다: 그 동네를 목록 첫 칸으로 옮긴다
    const homes = (saved.homes?.length ? saved.homes : saved.home ? [saved.home] : []).map(withId);
    const home = saved.home ? homes.find((h) => h.id === withId(saved.home!).id) ?? homes[0] : homes[0];
    set({ ...saved, homes, home, loaded: true });
  },
  set: async (p) => {
    // 예전 방식으로 home만 넘기면: 넣으면 목록에 더하고, 비우면 지금 동네를 목록에서 뺀다
    if ('home' in p && !('homes' in p)) {
      const cur = get();
      if (p.home) { const h = withId(p.home); p = { ...p, home: h, homes: [...cur.homes.filter((x) => x.id !== h.id), h] }; }
      else { const homes = cur.homes.filter((x) => x.id !== cur.home?.id); p = { ...p, homes, home: homes[0] }; }
    }
    set(p);
    const { home, homes, interests, shareToCommunity, agencyStats, prologueSeen, play } = get();
    await AsyncStorage.setItem(userKey(KEY), JSON.stringify({ home, homes, interests, shareToCommunity, agencyStats, prologueSeen, play }));
  },
  addHome: (h) => get().set({ home: h }),
  pickHome: async (id) => { const h = get().homes.find((x) => x.id === id); if (h) await get().set({ home: h, homes: get().homes }); },
  removeHome: async (id) => { const homes = get().homes.filter((x) => x.id !== id); await get().set({ homes, home: get().home?.id === id ? homes[0] : get().home }); },
}));

onAccountChange(() => usePrefs.setState({ ...INIT, home: undefined, loaded: false }));
