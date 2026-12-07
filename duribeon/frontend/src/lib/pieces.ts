// 동네 조각(포켓몬고의 포켓스톱처럼): 내 주변 길 위에 하루 단위로 흩어지는 작은 관찰 거리.
// 40m 안에서 누르면 모인다. 같은 날·같은 구역에서는 같은 자리에 생겨서 다시 와도 그대로다. 모은 기록은 이 기기에 둔다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAccountChange, userKey } from '@/lib/userKey';
import { create } from 'zustand';

import type { Category } from '@/data/types';

export type Piece = { id: string; lat: number; lng: number; kind: Category; prompt: string };

const PROMPTS: Record<Category, string[]> = {
  STREET: ['오래된 간판 하나 찾아보기', '계단이 있는 골목 지나기', '빛바랜 표지판 보기'],
  BUILDING: ['창문이 예쁜 집 찾아보기', '가장 오래돼 보이는 가게 보기', '옥상 텃밭 찾아보기'],
  ART: ['벽에 그려진 그림 찾아보기', '거리의 조형물 보기', '셔터에 그린 그림 찾아보기'],
  GREENERY: ['오늘 핀 꽃 찾아보기', '가장 큰 나무 올려다보기', '화분이 모인 창가 보기'],
  FACILITY: ['쉬어 갈 벤치 찾아보기', '동네 게시판 읽어 보기', '버스 정류장 이름 보기'],
};
const KINDS = Object.keys(PROMPTS) as Category[];

// 작은 결정적 난수(같은 씨앗이면 같은 결과)
function rand(seed: number) {
  let t = seed + 0x6d2b79f5;
  return () => { t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const day = () => new Date().toISOString().slice(0, 10);

/** 약 220m 격자 구역마다 조각 3개. 주변 9개 구역을 합쳐 보여 준다. */
export function piecesAround(at: { lat: number; lng: number }): Piece[] {
  const CELL = 0.002;
  const cy = Math.floor(at.lat / CELL), cx = Math.floor(at.lng / CELL);
  const out: Piece[] = [];
  const d = day();
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const y = cy + dy, x = cx + dx;
      const r = rand(Number(d.replace(/-/g, '')) * 7919 + y * 104729 + x * 1299709);
      for (let i = 0; i < 3; i++) {
        const kind = KINDS[Math.floor(r() * KINDS.length)];
        const list = PROMPTS[kind];
        out.push({ id: `${d}:${y}:${x}:${i}`, lat: (y + r()) * CELL, lng: (x + r()) * CELL, kind, prompt: list[Math.floor(r() * list.length)] });
      }
    }
  return out;
}

const KEY = 'duribeon.pieces.v1';
type Store = { got: Record<string, Category>; loaded: boolean; load: () => Promise<void>; collect: (p: Piece) => Promise<void>; count: () => number };

export const usePieces = create<Store>((set, get) => ({
  got: {},
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    const raw = await AsyncStorage.getItem(userKey(KEY));
    set({ got: raw ? JSON.parse(raw) : {}, loaded: true });
  },
  collect: async (p) => {
    const got = { ...get().got, [p.id]: p.kind };
    set({ got });
    await AsyncStorage.setItem(userKey(KEY), JSON.stringify(got));
  },
  count: () => Object.keys(get().got).length,
}));

onAccountChange(() => usePieces.setState({ got: {}, loaded: false }));
