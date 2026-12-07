// 아직 화면이 없던 서버 기능: 내 정보, 로그아웃·탈퇴, 비밀번호 재설정, 내 기록 관리, 공유 문구, 공동 미션 안내, AI 분석 초안.
// 서버 응답 모양은 duribeon-server의 dto와 같다.
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { File } from 'expo-file-system';

import { ApiError, photoSource, refreshToken, request as raw, saveTokens, type RequestSender } from '@/lib/api';
import { uploadVideo, videoForm, type UploadProgress } from '@/lib/uploadVideo';
import { useSession } from '@/store';
import type { Category, PhotoSrc } from './types';

export type Card = {
  friends?: boolean;
  id: string;
  spot_id: number;
  spot_name: string;
  author: string;
  ai_type: Category | null;
  ai_description: string | null;
  category: Category | null;
  story: string | null;
  observed_on: string | null;
  confirmed: boolean;
  is_public: boolean;
  photo_url: string | null;
  video_url?: string | null;
  observedKind: 'now' | 'memory' | null;
  withWhom: string | null;
  why: string | null;
  mine: boolean;
  likeCount: number;
  likedByMe: boolean;
};
export type Me = { id: string; email: string; nickname: string; loginId?: string; realName?: string; phoneNumber?: string };
export type Collection = { cards: Card[]; spotCount: number; typeCount: number; badges: Badge[]; totalSpots: number; totalTypes: number };
export type Badge = 'FIRST_DISCOVERY' | 'NEW_SPOTS' | 'NEW_TYPES' | 'REVISIT';
export type Mission = { id: number; zone_id: number; title: string; progress: number; target: number; complete: boolean; requirements: { category: Category; target: number; records: number }[] };
export type Hint = { missionId: number; hint: string; source: 'AI' | 'RULE' };
export type ShareCaption = { caption: string; placeName: string; hashtags: string[]; photoUrl: string | null };

export const BADGES: Record<Badge, string> = {
  FIRST_DISCOVERY: '첫 발견',
  NEW_SPOTS: '새 장소',
  NEW_TYPES: '새 유형',
  REVISIT: '다시 찾기',
};

const json = (body: unknown) => JSON.stringify(body);

/** 링크로 화면을 바로 열면 시작 화면을 거치지 않아 저장된 로그인이 아직 안 읽혔다. 먼저 읽고 부른다. */
async function request<T>(path: string, init?: RequestInit, send?: RequestSender): Promise<T> {
  const s = useSession.getState();
  if (!s.ready) await s.hydrate();
  return raw<T>(path, init, true, send);
}

/** 로그인이 필요한 화면: 저장된 로그인을 읽고, 없으면 시작 화면으로 보낸다. */
export function useSignedIn() {
  const user = useSession((s) => s.user);
  const ready = useSession((s) => s.ready);
  useEffect(() => {
    if (!ready) useSession.getState().hydrate();
    else if (!user) router.replace('/start');
  }, [ready, user]);
  return user;
}

// 이전 앱은 선택 항목을 이야기 뒤에 붙여 저장했다.
export function recordStory(c?: Card) {
  const raw = c?.story ?? '';
  if (c?.observedKind != null || c?.withWhom != null || c?.why != null) return { story: raw, withWhom: c.withWhom, why: c.why };
  const tail = /\s·\s(?:누구와:(\S+?))?(?:\s?왜:(\S+?))?$/;
  const match = raw.match(tail);
  return match && (match[1] || match[2])
    ? { story: raw.replace(tail, ''), withWhom: match[1], why: match[2] }
    : { story: raw };
}

export const photoOf = (c: Pick<Card, 'photo_url'>): PhotoSrc | undefined => photoSource(c.photo_url);

export const account = {
  me: () => request<Me>('/me'),

  rename: (nickname: string) => request<void>('/me', { method: 'PATCH', body: json({ nickname: nickname.trim() }) }),

  /** 서버의 갱신 토큰을 끊고 기기에서도 지운다. 서버 호출이 실패해도 기기에서는 로그아웃한다. */
  async logout() {
    try {
      const token = refreshToken();
      if (token) await request<void>('/auth/logout', { method: 'POST', body: json({ refreshToken: token }) });
    } catch {
      // 이미 만료된 토큰이면 서버에서 지울 것이 없다
    }
    await saveTokens(null);
  },

  /** 탈퇴: 계정과 내 기록이 지워진다. */
  async leave() {
    await request<void>('/me', { method: 'DELETE' });
    await saveTokens(null);
  },

  requestCode(email: string, loginId?: string) {
    const path = loginId === undefined ? '/auth/signup/email/request' : '/auth/password-reset/request';
    return raw<void>(path, { method: 'POST', body: json({ email, loginId }) });
  },
  async verifyCode(email: string, code: string, loginId?: string) {
    const path = loginId === undefined ? '/auth/signup/email/verify' : '/auth/password-reset/verify';
    try {
      return await raw<{token: string}>(path, { method: 'POST', body: json({ email, code, loginId }) });
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) throw new Error('인증번호가 맞지 않거나 만료됐어요. 다시 확인해 주세요.');
      throw e;
    }
  },
  findId(email: string, realName: string, phoneNumber: string) {
    return raw<void>('/auth/login-id/request', { method: 'POST', body: json({ email, realName, phoneNumber }) });
  },
  recoveryInfo(loginId: string, realName: string, phoneNumber: string) {
    return request<void>('/me/recovery-info', { method: 'PATCH', body: json({ loginId, realName, phoneNumber }) });
  },

  async completeReset(token: string, password: string) {
    try {
      await request<void>('/auth/password-reset/complete', { method: 'POST', body: json({ token: token.trim(), password }) });
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) throw new ApiError(400, '링크가 만료됐거나 맞지 않아요. 메일을 다시 받아 주세요.');
      throw e;
    }
  },

  collection: () => request<Collection>('/me/collection'),

  record: (id: string) => request<Card>(`/discoveries/${id}`),

  setPublic: (id: string, isPublic: boolean, roomIds: number[] = []) => request<void>(`/discoveries/${id}/visibility`, { method: 'PATCH', body: json({ isPublic, roomIds }) }),

  like: (id: string, liked: boolean) => request<Card>(`/discoveries/${id}/like?liked=${liked}`, { method: 'PUT' }),

  discardDraft: (id: string) => request<void>(`/discoveries/${id}?draftOnly=true`, { method: 'DELETE' }),

  /** 초안 취소와 기록 삭제가 같은 호출이다. */
  remove: (id: string) => request<void>(`/discoveries/${id}`, { method: 'DELETE' }),

  shareCaption: (id: string, showPlace: boolean) => request<ShareCaption>(`/discoveries/${id}/share-caption?showPlace=${showPlace}`, { method: 'POST' }),

  missions: (zoneId?: number) => request<Mission[]>(zoneId ? `/missions?zoneId=${zoneId}` : '/missions'),

  hint: (missionId: number) => request<Hint>(`/missions/${missionId}/hint`, { method: 'POST' }),

  /** 사진 초안을 올리며 AI에게 유형·설명 후보를 받는다(외부 분석 동의 후). 후보가 없으면 ai_type이 null이다. */
  async draft(spotId: string, photoUri: string | undefined, observedKind: 'now' | 'memory', analyze: boolean, video = false, progress?: UploadProgress) {
    const form = new FormData();
    form.append('spotId', spotId);
    form.append('analyze', String(analyze));
    form.append('observedKind', observedKind);
    if (video && photoUri) {
      await videoForm(photoUri, form);
    } else if (photoUri) {
      const file = Platform.OS === 'web' ? await (await fetch(photoUri)).blob() : new File(photoUri);
      if (!file.size) throw new Error('파일을 읽을 수 없어요. 앨범에서 다시 골라 주세요.');
      if (file.size > 5 * 1024 * 1024) throw new Error('사진은 5MB 이하로 골라 주세요.');
      if (/hei[cf]/i.test(`${file.type} ${photoUri}`)) throw new Error('JPG 또는 PNG 사진을 골라 주세요.');
      form.append('photo', file, file.type === 'image/png' ? 'photo.png' : 'photo.jpg');
    }
    const draft = await request<Card>('/discoveries', { method: 'POST', body: form },
      video ? (url, init) => uploadVideo(url, init, progress) : undefined);
    if (video && !draft.video_url) {
      await account.discardDraft(draft.id);
      throw new Error('서버에서 영상을 저장하지 못했어요.');
    }
    return draft;
  },
};
