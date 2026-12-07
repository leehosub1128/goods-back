// 내가 만든 장소: 서버 지점에는 만든 사람이 없어서, 이 기기에서 /spots/resolve로 새로 만든 장소 id를 기억한다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAccountChange, userKey } from '@/lib/userKey';
import { create } from 'zustand';

const KEY = 'duribeon.myplaces.v1';

export const useMyPlaces = create<{ ids: string[]; load: () => Promise<void>; add: (id: string) => Promise<void>; remove: (id: string) => Promise<void> }>((set, get) => ({
  ids: [],
  load: async () => { const raw = await AsyncStorage.getItem(userKey(KEY)); if (raw) set({ ids: JSON.parse(raw) }); },
  add: async (id) => {
    await get().load();
    if (get().ids.includes(id)) return;
    const ids = [...get().ids, id];
    set({ ids });
    await AsyncStorage.setItem(userKey(KEY), JSON.stringify(ids));
  },
  /** 내 목록에서만 뺀다(서버 장소와 이웃 기록은 그대로) */
  remove: async (id) => {
    const ids = get().ids.filter((x) => x !== id);
    set({ ids });
    await AsyncStorage.setItem(userKey(KEY), JSON.stringify(ids));
  },
}));

onAccountChange(() => useMyPlaces.setState({ ids: [] }));
