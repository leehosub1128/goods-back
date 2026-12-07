// 앱이 쓰는 데이터 함수: 두리번 서버(duribeon-server) API를 앱의 모양으로 바꿔 준다. 화면은 이 파일만 부른다.
import { recordStory, type Card } from './account';
import { photoSource, request } from '@/lib/api';
import type { Category, DuriRecord, NewRecord, PlaceSummary, User } from './types';

/** 이 거리 안에 들어오면 '발견'으로 본다. */
export const NEAR_M = 40;

// ---------- 서버 응답 타입
type Spot = { id: number; zone_id: number; name: string; description: string; latitude: number; longitude: number; status: 'UNVISITED' | 'VISITED' | 'RECORDED'; public_count: number };
/** 장소의 공공데이터 출처(안산시 도시공원 표준데이터·TourAPI). 서버 SpotDetailResponse.sources */
export type PlaceSource = { source: 'PARK' | 'TOUR' | string; externalId: string; sourceName: string; address?: string | null; category?: string | null; facilities?: string | null; image?: string | null; sourceUpdated?: string | null };
type SpotDetail = Spot & { records: Card[]; missions: Mission[]; sources?: PlaceSource[] };
export type Mission = { id: number; zone_id: number; title: string; progress: number; target: number; complete: boolean; requirements: { category: Category; target: number; records: number }[] };
type Zone = { id: number; name: string; counts: { category: Category; records: number }[]; message?: string };
type Collection = { cards: Card[]; spotCount: number; typeCount: number; badges: string[]; totalSpots: number; totalTypes: number };

export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

let zoneNames: Promise<Record<number, string>> | undefined;
async function zoneName(id: number) {
  zoneNames ??= request<Zone[]>('/zones').then((rows) => Object.fromEntries(rows.map((z) => [z.id, z.name])))
    .catch((error) => { zoneNames = undefined; throw error; });
  return (await zoneNames)[id] ?? '우리 동네';
}

export function toRecord(c: Card): DuriRecord {
  const year = c.observed_on ? Number(c.observed_on.slice(0, 4)) : new Date().getFullYear();
  const s = recordStory(c);
  return {
    id: c.id,
    placeId: String(c.spot_id),
    mine: c.mine, likeCount: c.likeCount, likedByMe: c.likedByMe,
    authorNick: c.author,
    photo: photoSource(c.photo_url),
    videoPath: c.video_url ?? undefined,
    story: s.story,
    withWhom: s.withWhom ?? undefined,
    why: s.why ?? undefined,
    category: c.category ?? undefined,
    observedOn: c.observed_on ?? undefined,
    observedKind: c.observedKind ?? (year < new Date().getFullYear() ? 'memory' : 'now'),
    observedYear: year,
    visibility: c.is_public ? 'public' : c.friends ? 'friends' : 'private',
    createdAt: c.observed_on ?? '',
  };
}

/** 타임라인 한 장면: 기록 + 그 장면이 있었던 장소 이름. */
export type TimelineEntry = LifeRecord;

/** 관찰한 때(없으면 연도) 순. 같은 날이면 먼저 남긴 순서를 지킨다. */
const byObserved = <T extends DuriRecord>(rows: T[]) =>
  rows.map((r, i) => ({ r, i, k: r.observedOn ?? `${r.observedYear}-01-01` }))
    .sort((a, b) => a.k.localeCompare(b.k) || a.i - b.i)
    .map((x) => x.r);

// 공공데이터 장소는 설명이 '근린공원 · 주소', '관광지 · 주소'처럼 종류로 시작한다.
const PUBLIC_KINDS = ['어린이공원', '근린공원', '소공원', '문화공원', '수변공원', '체육공원', '역사공원', '묘지공원', '관광지', '문화시설', '기타'];
function publicKind(desc?: string): string | undefined {
  const head = desc?.split(' · ')[0]?.trim();
  return head && PUBLIC_KINDS.includes(head) ? head : undefined;
}
/** '햇살'처럼 이름만 있는 공원은 '햇살 어린이공원'으로 */
function displayName(name: string, kind?: string) {
  return kind && kind.endsWith('공원') && !/(공원|광장|숲|정원)$/.test(name) ? `${name} ${kind}` : name;
}

function toPlace(s: Spot, dong: string, from?: { lat: number; lng: number }, cards: Card[] = []): PlaceSummary {
  const cats = cards.map((c) => c.category).filter(Boolean) as Category[];
  const top = cats.sort((a, b) => cats.filter((x) => x === b).length - cats.filter((x) => x === a).length)[0];
  return {
    id: String(s.id),
    no: s.id,
    name: displayName(s.name, publicKind(s.description)),
    kind: publicKind(s.description),
    description: s.description,
    category: top ?? 'GREENERY',
    dong,
    lat: s.latitude,
    lng: s.longitude,
    recordCount: s.public_count,
    authorCount: new Set(cards.filter((c) => c.is_public).map((c) => c.author)).size,
    coverPhoto: photoSource(cards.find((c) => c.photo_url)?.photo_url),
    foundByMe: s.status === 'RECORDED',
    status: s.status,
    distanceM: from ? Math.round(distanceM({ lat: s.latitude, lng: s.longitude }, from)) : undefined,
  };
}

export const repo = {
  /** 지점 목록(가까운 순). 동네 장소 수가 적어 반경으로 자르지 않고 모두 보인다. */
  /** 화면 범위(BBOX)의 장소. 서버가 bbox를 지원하면 그 범위만, 아니면 전체가 온다(lib/spotsView가 거른다). */
  async spotsInBox(bbox: [number, number, number, number], zoom: number, at?: { lat: number; lng: number }): Promise<PlaceSummary[]> {
    const spots = await request<Spot[]>(`/spots?bbox=${bbox.map((x) => x.toFixed(5)).join(',')}&zoom=${Math.round(zoom)}`);
    return Promise.all(spots.map(async (s) => toPlace(s, await zoneName(s.zone_id), at)));
  },

  async nearbyPlaces(at?: { lat: number; lng: number }): Promise<PlaceSummary[]> {
    const spots = await request<Spot[]>('/spots');
    const out = await Promise.all(spots.map(async (s) => toPlace(s, await zoneName(s.zone_id), at)));
    return out.sort((a, b) => at ? (a.distanceM ?? 0) - (b.distanceM ?? 0) : a.name.localeCompare(b.name, 'ko'));
  },

  async place(id: string): Promise<PlaceSummary | undefined> {
    const d = await request<SpotDetail>(`/spots/${id}`);
    return { ...toPlace(d, await zoneName(d.zone_id), undefined, d.records), sources: d.sources ?? [] };
  },

  /** 새 장소를 넣을 구역: 가까운 장소들이 속한 구(상록구·단원구)를 고르고, 없으면 첫 구역. */
  async zoneFor(at: { lat: number; lng: number }): Promise<number | undefined> {
    const [zs, near] = await Promise.all([request<Zone[]>('/zones'), repo.nearestSpots(at, 8)]);
    const named = near.map((p) => zs.find((z) => z.name === p.dong)).filter(Boolean) as Zone[];
    return (named.find((z) => z.name.endsWith('구')) ?? named[0] ?? zs[0])?.id;
  },

  /** 장소 이야기: 확정된 기록. 비공개는 서버가 작성자 본인에게만 준다. 관찰 시기 순. */
  async placeRecords(id: string): Promise<DuriRecord[]> {
    const d = await request<SpotDetail>(`/spots/${id}`);
    return d.records.filter((c) => c.confirmed).map(toRecord).sort((a, b) => (a.observedOn ?? '').localeCompare(b.observedOn ?? ''));
  },

  async missions(id: string): Promise<Mission[]> {
    return (await request<SpotDetail>(`/spots/${id}`)).missions;
  },

  /** 기록 남기기 전: 가장 가까운 지점들. */
  async nearestSpots(at: { lat: number; lng: number }, n = 3): Promise<PlaceSummary[]> {
    return (await repo.nearbyPlaces(at)).slice(0, n);
  },

  zones: () => request<Zone[]>('/zones'),

  /** 장소의 공공데이터 출처(종류·주소·시설). 없으면 빈 배열. */
  sources: async (id: string) => (await request<SpotDetail>(`/spots/${id}`)).sources ?? [],

  resolve: (name: string, zoneId: number, at: { lat: number; lng: number }) =>
    request<{ id: number; created: boolean }>('/spots/resolve', {
      method: 'POST', body: JSON.stringify({ name: name.trim(), zoneId, latitude: at.lat, longitude: at.lng }),
    }),

  async visit(id: string) {
    await request(`/spots/${id}/visit`, { method: 'PUT' });
  },

  /** 사진 초안을 올린 뒤 유형·이야기·관찰 날짜·공개 범위로 확정한다. */
  async confirmRecord(draftId: string, input: NewRecord) {
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    const observedOn = input.observedKind === 'now' ? today : `${input.observedYear}-01-01`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      return await request<Card>(`/discoveries/${draftId}/confirm`, {
        method: 'PUT', signal: controller.signal,
        body: JSON.stringify({ category: input.category, story: input.story.trim(), withWhom: input.withWhom, why: input.why, observedOn, isPublic: input.visibility === 'public', roomIds: input.visibility === 'friends' ? input.roomIds : [] }),
      });
    } catch (error) {
      if (controller.signal.aborted) throw new Error('저장 확인이 늦어지고 있어요. 다시 누르면 올린 파일로 저장을 확인해요.');
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  },

  /** 내 도감: 내가 확정한 기록을 장소별로 묶는다. */
  async dex(_me: User) {
    const col = await request<Collection>('/me/collection');
    const bySpot = new Map<number, Card[]>();
    col.cards.filter((c) => c.confirmed).forEach((c) => bySpot.set(c.spot_id, [...(bySpot.get(c.spot_id) ?? []), c]));
    const spots = await request<Spot[]>('/spots');
    const cells = await Promise.all(
      [...bySpot.entries()].map(async ([sid, cards]) => {
        const s = spots.find((x) => x.id === sid);
        const base = s ? toPlace(s, await zoneName(s.zone_id), undefined, cards) : ({ id: String(sid), no: sid, name: cards[0].spot_name, category: cards[0].category ?? 'GREENERY', dong: '', lat: 0, lng: 0, recordCount: cards.length, authorCount: 1, foundByMe: true } as PlaceSummary);
        return { ...base, found: true, myCount: cards.length, newest: false };
      }),
    );
    return { cells: cells.sort((a, b) => a.no - b.no), badges: col.badges, spotCount: col.spotCount, totalSpots: col.totalSpots, typeCount: col.typeCount, totalTypes: col.totalTypes };
  },

  /** 우리 동네: 구역 단위 기록 수와 장소 목록. */
  async town() {
    const [zs, spots] = await Promise.all([request<Zone[]>('/zones'), request<Spot[]>('/spots')]);
    return zs.map((z) => ({
      id: z.id,
      dong: z.name,
      message: z.message,
      counts: z.counts,
      recordCount: z.counts.reduce((n, c) => n + c.records, 0),
      places: spots.filter((s) => s.zone_id === z.id).map((s) => toPlace(s, z.name)),
    }));
  },

  /** 장소 타임라인: 이 장소에 쌓인 생활 기록을 관찰 시기 순으로. */
  async placeTimeline(id: string): Promise<{ place?: PlaceSummary; entries: TimelineEntry[] }> {
    const d = await request<SpotDetail>(`/spots/${id}`);
    const place = toPlace(d, await zoneName(d.zone_id), undefined, d.records);
    return { place, entries: byObserved(d.records.filter((c) => c.confirmed).map((c) => ({ ...toRecord(c), placeName: d.name }))) };
  },

  /** 나의 타임라인: 내가 남긴 장면을 관찰 시기 순으로. */
  async myTimeline(): Promise<TimelineEntry[]> {
    const col = await request<Collection>('/me/collection');
    return byObserved(col.cards.filter((c) => c.confirmed).map((c) => ({ ...toRecord(c), placeName: c.spot_name })));
  },

  async missionsAll(): Promise<Mission[]> {
    return request<Mission[]>('/missions');
  },
};

// ---------- 동네 생활사: 주민 기록으로 만든 시기·연결
export type LifeRecord = DuriRecord & { placeName: string };
export type Link = { from: string; to: string; kind: 'same-place' | 'same-person' | 'same-reason'; label: string };

/** 동네 전체의 공개 기록(내 비공개 포함)을 관찰 연도 순으로 모은다. */
/** home(등록한 내 동네)을 주면 그 반경 안의 장소만 모은다. */
export async function neighborhoodRecords(_me?: User | null, home?: { lat: number; lng: number; radiusM: number }): Promise<{ places: PlaceSummary[]; records: LifeRecord[] }> {
  const spots = (await request<Spot[]>('/spots')).filter((s) => !home || distanceM(home, { lat: s.latitude, lng: s.longitude }) <= home.radiusM);
  // 공공 장소에는 아직 기록이 없는 곳이 많다. 내 비공개 기록도 상세 조회에 포함한다.
  const details = await Promise.all(spots.map((s) =>
    s.public_count > 0 || s.status === 'RECORDED'
      ? request<SpotDetail>(`/spots/${s.id}`)
      : { ...s, records: [] as Card[] },
  ));
  const places = await Promise.all(details.map(async (d) => toPlace(d, await zoneName(d.zone_id), undefined, d.records)));
  const records = details
    .flatMap((d) => d.records.filter((c) => c.confirmed).map((c) => ({ ...toRecord(c), placeName: d.name })))
    .sort((a, b) => (a.observedOn ?? '').localeCompare(b.observedOn ?? ''));
  return { places, records };
}

/** 기록 사이의 연결: 같은 자리의 다른 시기, 같은 이웃의 다른 장소, 같은 이유로 찾은 곳. */
export function linkRecords(records: LifeRecord[]): Map<string, Link> {
  const out = new Map<string, Link>();
  records.forEach((r, i) => {
    if (i === 0) return;
    const before = records.slice(0, i).reverse();
    const samePlace = before.find((b) => b.placeId === r.placeId);
    const samePerson = before.find((b) => b.authorNick === r.authorNick && b.placeId !== r.placeId);
    const sameWhy = r.why && before.find((b) => b.why === r.why && b.placeId !== r.placeId);
    if (samePlace) out.set(r.id, { from: samePlace.id, to: r.id, kind: 'same-place', label: r.observedYear === samePlace.observedYear ? '같은 자리, 다른 시선' : `같은 자리, ${r.observedYear - samePlace.observedYear}년 뒤` });
    else if (samePerson) out.set(r.id, { from: samePerson.id, to: r.id, kind: 'same-person', label: `${r.authorNick}님의 다른 기억` });
    else if (sameWhy) out.set(r.id, { from: sameWhy.id, to: r.id, kind: 'same-reason', label: `둘 다 '${r.why}' 하러 찾은 곳` });
  });
  return out;
}
