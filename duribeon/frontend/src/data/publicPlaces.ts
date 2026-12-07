// 공공데이터 장소(한국관광공사 TourAPI): 서버가 키를 숨기고 대신 부른다. 목록과 미션은 저장된 안산 공원·관광지 자료를 사용한다.
import { request } from '@/lib/api';
import { distanceM } from './repo';

export type PublicPlace = {
  contentId: string;
  spotId?: number; // 서버가 확인한 두리번 장소 ID
  type: string; // TourAPI contentTypeId
  typeLabel: string; // 관광지, 문화시설, 축제·행사, 레포츠, 쇼핑, 음식점
  title: string;
  address?: string | null;
  image?: string | null;
  thumbnail?: string | null;
  latitude: number;
  longitude: number;
  distanceM?: number | null;
};

export type PublicPlaceDetail = {
  place: PublicPlace;
  overview?: string | null;
  tel?: string | null;
  homepage?: string | null;
  useTime?: string | null;
  restDate?: string | null;
  images: string[];
  source: string; // 출처 표기(공공누리)
};

export type StepKind = 'visit' | 'now' | 'memory';
export type PlaceMission = {
  id: string;
  title: string;
  description: string;
  reward: string;
  place: PublicPlace;
  steps: { kind: StepKind; label: string }[];
};
export type PlaceMissionProgress = PlaceMission & { done: boolean[]; spotId?: string };

type Spot = { id: number; zone_id: number; name: string; latitude: number; longitude: number; status: 'UNVISITED' | 'VISITED' | 'RECORDED' };
type Card = { spot_id: number; observed_on: string | null; observedKind?: 'now' | 'memory' | null; confirmed: boolean };

/** 공공데이터 장소와 두리번 지점을 같은 곳으로 보는 거리. 서버 resolve(30m)보다 넉넉하게. */
const SAME_M = 60;

const at = (p: { latitude: number; longitude: number }) => ({ lat: p.latitude, lng: p.longitude });

export const publicPlaces = {
  nearby: (lat: number, lng: number, radius = 1500) => request<PublicPlace[]>(`/places/nearby?lat=${lat}&lng=${lng}&radius=${radius}`),

  detail: (contentId: string) => request<PublicPlaceDetail>(`/places/${encodeURIComponent(contentId)}`),

  /** 두리번 지점과 같은 곳의 공공데이터. 없으면 undefined(서버 204). */
  forSpot: async (spotId: string) => (await request<PublicPlaceDetail | undefined>(`/spots/${spotId}/public-place`)) ?? undefined,

  /** 주변 장소 미션과 내 진행: 장소 60m 안 지점의 방문 상태와 내 확정 기록으로 계산한다. */
  async missions(lat: number, lng: number): Promise<PlaceMissionProgress[]> {
    const [missions, spots, col] = await Promise.all([
      request<PlaceMission[]>(`/places/missions?lat=${lat}&lng=${lng}`),
      request<Spot[]>('/spots'),
      request<{ cards: Card[] }>('/me/collection'),
    ]);
    const year = new Date().getFullYear();
    return missions.map((m) => {
      const near = spots.filter((s) => m.place.spotId != null ? s.id === m.place.spotId : distanceM(at(s), at(m.place)) <= SAME_M);
      const ids = new Set(near.map((s) => s.id));
      const mine = col.cards.filter((c) => c.confirmed && ids.has(c.spot_id));
      const isMemory = (c: Card) => (c.observedKind ? c.observedKind === 'memory' : Number(c.observed_on?.slice(0, 4)) < year);
      const done = m.steps.map((st) =>
        st.kind === 'visit' ? near.some((s) => s.status !== 'UNVISITED') || mine.length > 0
        : st.kind === 'now' ? mine.some((c) => !isMemory(c))
        : mine.some(isMemory),
      );
      return { ...m, done, spotId: near[0] ? String(near[0].id) : undefined };
    });
  },

  /** 공공데이터 장소에 기록하기 전: 30m 안 지점에 잇거나 그 자리에 새 지점을 만든다. 구역은 가장 가까운 지점의 구역. */
  async spotFor(p: PublicPlace): Promise<string> {
    if (p.spotId != null) return String(p.spotId);
    const spots = await request<Spot[]>('/spots');
    const nearest = [...spots].sort((a, b) => distanceM(at(a), at(p)) - distanceM(at(b), at(p)))[0];
    const zoneId = nearest?.zone_id ?? (await request<{ id: number }[]>('/zones'))[0]?.id ?? 1;
    const r = await request<{ id: number; created: boolean }>('/spots/resolve', {
      method: 'POST',
      body: JSON.stringify({ zoneId, name: p.title.slice(0, 100), latitude: p.latitude, longitude: p.longitude }),
    });
    return String(r.id);
  },
};
