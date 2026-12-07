import { ApiError, photoSource, request } from '@/lib/api';
import type { Card } from './account';
import { toRecord, type LifeRecord } from './repo';
import type { PhotoSrc } from './types';

export type Group = { id: number; name: string; inviteCode: string; memberCount: number; recordCount: number; coverPhotoUrl: string | null; updatedAt: string };
export type GroupMember = { id: string; nickname: string; role: 'OWNER' | 'MEMBER'; joinedAt: string };
type GroupCard = Card & { spot_lat: number; spot_lng: number; shared_by: string; shared_at: string };
type Following = { shareCode: string; name: string; recordCount: number; coverPhotoUrl: string | null };
type DexSharing = { shareCode: string | null; following: Following[] };
type GroupDetailRaw = Group & Partial<DexSharing> & { members: GroupMember[]; records: GroupCard[] };
type SharedRaw = Pick<Group, 'name' | 'memberCount' | 'recordCount' | 'coverPhotoUrl'> & { shareCode: string; records: GroupCard[] };

/** 커뮤니티 기록: 타임라인 카드 + 지도 좌표 */
export type GroupRecord = LifeRecord & { lat: number; lng: number; sharedBy: string; sharedAt: string };
export type GroupDetail = Group & Partial<DexSharing> & { cover?: PhotoSrc; members: GroupMember[]; records: GroupRecord[] };
export type SharedGroup = Omit<SharedRaw, 'records'> & { cover?: PhotoSrc; records: GroupRecord[] };

export function hasDexSharing(g: GroupDetail): g is GroupDetail & DexSharing {
  return g.shareCode !== undefined && Array.isArray(g.following);
}

export function normalizeInviteCode(input: unknown): string | undefined {
  if (typeof input !== 'string') return;
  const code = input.trim();
  return /^[A-Za-z0-9]{6}$/.test(code) ? code.toUpperCase() : undefined;
}

const byObserved = (a: GroupRecord, b: GroupRecord) => (a.observedOn ?? '').localeCompare(b.observedOn ?? '') || a.sharedAt.localeCompare(b.sharedAt);
const toRecords = (cards: GroupCard[]) => cards.map(c => ({
  ...toRecord(c), placeName: c.spot_name, lat: c.spot_lat, lng: c.spot_lng, sharedBy: c.shared_by, sharedAt: c.shared_at,
})).sort(byObserved);

export function normalizeDexCode(input: unknown) {
  if (typeof input !== 'string') return;
  const code = input.trim();
  return /^DX-[a-z0-9]{1,9}$/i.test(code) ? code.toUpperCase() : undefined;
}

type DexEndpoints = { read: boolean; follow: boolean };
let dexEndpoints: Promise<DexEndpoints> | undefined;
// 방 API만 제공하는 서버에서 도감 공유·담기 버튼이 작동하는 것처럼 보이지 않게 한다.
export function supportedDexEndpoints(): Promise<DexEndpoints> {
  dexEndpoints ??= request<{ paths: Record<string, { get?: unknown; post?: unknown }> }>('/openapi.json')
    .then(({ paths }) => ({
      read: Object.entries(paths).some(([p, ops]) => /^\/groups\/shared\/\{[^}]+\}$/.test(p) && !!ops.get),
      follow: Object.entries(paths).some(([p, ops]) => /^\/groups\/\{[^}]+\}\/following$/.test(p) && !!ops.post),
    }))
    .catch(() => { dexEndpoints = undefined; return { read: false, follow: false }; });
  return dexEndpoints;
}

export const groups = {
  list: (signal?: AbortSignal) => request<Group[]>('/groups', { signal }),
  create: (name: string) => request<Group>('/groups', { method: 'POST', body: JSON.stringify({ name: name.trim() }) }),
  async join(input: string) {
    const inviteCode = normalizeInviteCode(input);
    if (!inviteCode) throw new Error('초대 코드의 영문·숫자 6자리를 확인해 주세요.');
    try {
      return await request<Group>('/groups/join', { method: 'POST', body: JSON.stringify({ inviteCode }) });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) throw new Error('초대 코드를 다시 확인해 주세요.');
      if (e instanceof ApiError && e.status === 409) throw new Error('방 정원(30명)이 다 찼어요.');
      if (e instanceof ApiError && e.status === 429) throw new Error('여러 번 시도했어요. 1분 뒤 다시 입력해 주세요.');
      throw e;
    }
  },
  async detail(id: string, signal?: AbortSignal): Promise<GroupDetail> {
    const g = await request<GroupDetailRaw>(`/groups/${encodeURIComponent(id)}`, { signal });
    return { ...g, cover: photoSource(g.coverPhotoUrl), records: toRecords(g.records) };
  },
  sharing: (id: string, enabled: boolean) => request<{ shareCode: string | null }>(`/groups/${encodeURIComponent(id)}/sharing`, { method: 'PUT', body: JSON.stringify({ enabled }) }),
  async shared(input: string, signal?: AbortSignal): Promise<SharedGroup> {
    const code = normalizeDexCode(input);
    if (!code) throw new Error('DX-로 시작하는 도감 공유 코드를 확인해 주세요.');
    try {
      const g = await request<SharedRaw>(`/groups/shared/${encodeURIComponent(code)}`, { signal });
      return { ...g, cover: photoSource(g.coverPhotoUrl), records: toRecords(g.records) };
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 405)) throw new Error('공유 도감을 찾을 수 없어요. 코드와 도감 공유 상태를 확인해 주세요.');
      throw e;
    }
  },
  follow: (id: string, shareCode: string) => request<void>(`/groups/${encodeURIComponent(id)}/following`, { method: 'POST', body: JSON.stringify({ shareCode: shareCode.trim().toUpperCase() }) }),
  unfollow: (id: string, shareCode: string) => request<void>(`/groups/${encodeURIComponent(id)}/following/${encodeURIComponent(shareCode)}`, { method: 'DELETE' }),
};
