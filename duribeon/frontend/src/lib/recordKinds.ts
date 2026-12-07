// 기록 종류 여러 개 + 내가 붙이는 종류(태그).
// 서버는 아직 기록 하나에 기본 종류 하나만 받는다(DiscoveryService TYPES 다섯 가지). 그래서 고른 것 중 첫 기본 종류를 서버 category로 보내고,
// 고른 종류 전체와 내가 만든 종류는 이 기기에 기록 id별로 둔다(계정마다 따로). 서버가 categories·tags를 받게 되면 그대로 올려 보내면 된다.
// 제안: docs/기록-종류-여러개-API-제안.md
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import type { Category } from '@/data/types';
import { onAccountChange, userKey } from '@/lib/userKey';

export type Kinds = { kinds: Category[]; tags: string[] };
const KEY = 'duribeon.recordKinds.v1';

type Store = {
  byRecord: Record<string, Kinds>;
  myTags: string[]; // 내가 써 본 종류(다음 기록 때 칩으로 다시 보인다)
  loaded: boolean;
  load: () => Promise<void>;
  save: (recordId: string, k: Kinds) => Promise<void>;
};

export const useRecordKinds = create<Store>((set, get) => ({
  byRecord: {},
  myTags: [],
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    const raw = await AsyncStorage.getItem(userKey(KEY));
    set({ ...(raw ? JSON.parse(raw) : {}), loaded: true });
  },
  save: async (recordId, k) => {
    await get().load();
    const myTags = [...new Set([...k.tags, ...get().myTags])].slice(0, 30);
    const byRecord = { ...get().byRecord, [recordId]: k };
    set({ byRecord, myTags });
    await AsyncStorage.setItem(userKey(KEY), JSON.stringify({ byRecord, myTags }));
  },
}));
onAccountChange(() => useRecordKinds.setState({ byRecord: {}, myTags: [], loaded: false }));

/** 서버에 보낼 기본 종류: 고른 것 중 첫째 */
export const primaryKind = (k: Kinds) => k.kinds[0];
