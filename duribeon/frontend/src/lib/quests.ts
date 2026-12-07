// 퀘스트 진행은 내 기록과 방문에서 계산하고, 서버와 이 기기에서 받은 도장을 합친다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAccountChange, userKey } from '@/lib/userKey';
import { create } from 'zustand';

import { request } from '@/lib/api';
import type { QuestState } from '@/data/quests';
import type { Category } from '@/data/types';

type Spot = { id: number; name: string; status: 'UNVISITED' | 'VISITED' | 'RECORDED' };
type Card = { spot_name: string; category: Category | null; observed_on: string | null; story: string | null; withWhom?: string | null; confirmed: boolean };

const EMPTY: QuestState = { visited: new Set(), recorded: new Set(), categoriesNow: new Set(), memories: 0, withNeighbors: 0, total: 0, greenThisSeason: 0 };
const KEY = 'duribeon.stamps.v1';
let refreshVersion = 0;

type Store = {
  state: QuestState;
  stamps: Record<string, string>; // 퀘스트 id → 받은 날짜
  refresh: () => Promise<void>;
  claim: (id: string) => Promise<void>;
};

export const useQuests = create<Store>((set, get) => ({
  state: EMPTY,
  stamps: {},
  refresh: async () => {
    const version = ++refreshVersion;
    const storageKey = userKey(KEY);
    const [spots, col, raw] = await Promise.all([
      request<Spot[]>('/spots'),
      request<{ cards: Card[]; questStamps?: Record<string, string> }>('/me/collection'),
      AsyncStorage.getItem(storageKey),
    ]);
    if (version !== refreshVersion || storageKey !== userKey(KEY)) return;
    const year = new Date().getFullYear();
    const cards = col.cards.filter((c) => c.confirmed);
    const s: QuestState = {
      visited: new Set(spots.filter((x) => x.status !== 'UNVISITED').map((x) => x.name)),
      recorded: new Set(cards.map((c) => c.spot_name)),
      categoriesNow: new Set(cards.filter((c) => c.category && Number(c.observed_on?.slice(0, 4)) >= year).map((c) => c.category!)),
      memories: cards.filter((c) => Number(c.observed_on?.slice(0, 4)) < year).length,
      withNeighbors: cards.filter((c) => ['가족', '친구', '이웃'].includes(c.withWhom ?? '') || /누구와:(가족|친구|이웃)/.test(c.story ?? '')).length,
      total: cards.length,
      greenThisSeason: cards.filter((c) => c.category === 'GREENERY' && [8, 9, 10].includes(Number(c.observed_on?.slice(5, 7)) - 1) && Number(c.observed_on?.slice(0, 4)) === year).length,
    };
    cards.forEach((c) => s.visited.add(c.spot_name));
    set({ state: s, stamps: { ...(raw ? JSON.parse(raw) : {}), ...get().stamps, ...col.questStamps } });
  },
  claim: async (id) => {
    const storageKey = userKey(KEY);
    const stamps = { ...get().stamps, [id]: new Date().toISOString() };
    set({ stamps });
    await AsyncStorage.setItem(storageKey, JSON.stringify(stamps));
  },
}));

onAccountChange(() => {
  refreshVersion += 1;
  useQuests.setState({ state: EMPTY, stamps: {} });
});
