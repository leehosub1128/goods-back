// 화면 범위(BBOX)만 불러오기 + 줌에 맞춘 클러스터링 + 사진 원에 쓸 대표 사진.
// 서버에 GET /spots?bbox=서,남,동,북&zoom= 을 보낸다. 서버가 아직 bbox를 모르면 전체가 오는데,
// 그때는 한 번 받은 목록을 기억해 두고 앱이 범위만 걸러 쓴다(다시 부르지 않음). 서버가 범위로 걸러 주기 시작하면 그대로 범위마다 부른다.
import { create } from 'zustand';

import { repo } from '@/data/repo';
import type { PhotoSrc, PlaceSummary } from '@/data/types';

export type BBox = [number, number, number, number];
const inBox = (b: BBox, p: { lat: number; lng: number }) => p.lng >= b[0] && p.lng <= b[2] && p.lat >= b[1] && p.lat <= b[3];
const pad = (b: BBox, k = 0.25): BBox => { const dx = (b[2] - b[0]) * k, dy = (b[3] - b[1]) * k; return [b[0] - dx, b[1] - dy, b[2] + dx, b[3] + dy]; };
const key = (b: BBox) => b.map((x) => x.toFixed(3)).join(',');

type Store = {
  byId: Record<string, PlaceSummary>;
  loaded: BBox[]; // 이미 불러온 범위
  serverFilters: boolean | null; // 서버가 bbox로 걸러 주는지(첫 응답으로 판단)
  covers: Record<string, PhotoSrc | null>;
  ensure: (bbox: BBox, zoom: number, at?: { lat: number; lng: number }) => Promise<void>;
  cover: (id: string) => void;
};

const covered = (outer: BBox, inner: BBox) => outer[0] <= inner[0] && outer[1] <= inner[1] && outer[2] >= inner[2] && outer[3] >= inner[3];
const pending = new Set<string>();

export const useSpotsView = create<Store>((set, get) => ({
  byId: {},
  loaded: [],
  serverFilters: null,
  covers: {},
  ensure: async (bbox, zoom, at) => {
    const s = get();
    if (s.serverFilters === false && s.loaded.length) return; // 전체를 이미 받음
    if (s.loaded.some((b) => covered(b, bbox))) return;
    const want = pad(bbox);
    const k = key(want);
    if (pending.has(k)) return;
    pending.add(k);
    try {
      const list = await repo.spotsInBox(want, zoom, at);
      const outside = list.some((p) => !inBox(want, p));
      const byId = { ...get().byId };
      list.forEach((p) => { byId[p.id] = p; });
      set({ byId, loaded: [...get().loaded, want], serverFilters: get().serverFilters ?? !outside });
    } finally { pending.delete(k); }
  },
  // 기록이 있는 장소의 대표 사진을 한 번만 불러 둔다
  cover: (id) => {
    if (id in get().covers || pending.has('c' + id)) return;
    pending.add('c' + id);
    repo.place(id).then((p) => set({ covers: { ...get().covers, [id]: p?.coverPhoto ?? null } })).catch(() => set({ covers: { ...get().covers, [id]: null } })).finally(() => pending.delete('c' + id));
  },
}));

export function placesIn(byId: Record<string, PlaceSummary>, bbox?: BBox) {
  const all = Object.values(byId);
  return bbox ? all.filter((p) => inBox(bbox, p)) : all;
}

/** 줌에 맞춘 클러스터 칸 크기(미터): 화면에서 약 72px 안의 장소를 하나로 묶는다 */
export function cellMeters(zoom: number, lat: number) {
  const mpp = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
  return Math.max(15, mpp * 72);
}
