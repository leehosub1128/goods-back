// 로그인 상태. 토큰은 lib/api가 보안 저장소에 둔다.
import { create } from 'zustand';

import type { User } from '@/data/types';
import { ApiError, loadTokens, loginRequest, request, saveTokens } from '@/lib/api';

type Me = { id: string; email: string; nickname: string; loginId?: string | null; realName?: string | null; phoneNumber?: string | null };
const toUser = (m: Me): User => ({ id: m.id, nick: m.nickname, email: m.email, loginId: m.loginId ?? undefined, realName: m.realName ?? undefined, phoneNumber: m.phoneNumber ?? undefined });

type Session = {
  user: User | null;
  ready: boolean;
  socialRegistration: string | null;
  setSocialRegistration: (code: string | null) => void;
  finishSocial: (tokens: import('@/lib/api').Tokens) => Promise<void>;
  hydrate: () => Promise<void>;
  signUp: (email: string, password: string, nick: string, loginId: string, realName: string, phoneNumber: string, emailToken: string) => Promise<void>;
  logIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

/** 로그인 직후 내 정보. 실패해도 '비밀번호가 틀렸다'로 보이지 않게 따로 알린다. */
async function me() {
  try {
    return await request<Me>('/me');
  } catch (e) {
    await saveTokens(null);
    throw new ApiError(e instanceof ApiError ? e.status : 0, '로그인은 됐지만 내 정보를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.');
  }
}

export const useSession = create<Session>((set, get) => ({
  user: null,
  ready: false,
  socialRegistration: null,
  setSocialRegistration: (socialRegistration) => set({ socialRegistration }),
  finishSocial: async (tokens) => {
    await saveTokens(tokens);
    set({ user: toUser(await loginRequest<Me>('/me')), ready: true, socialRegistration: null });
  },
  hydrate: async () => {
    try {
      if (await loadTokens()) set({ user: toUser(await request<Me>('/me')) });
    } catch {
      await saveTokens(null);
    } finally {
      set({ ready: true });
    }
  },
  signUp: async (email, password, nick, loginId, realName, phoneNumber, emailToken) => {
    await saveTokens(await request('/auth/signup', { method: 'POST', body: JSON.stringify({ email, password, loginId, realName, nickname: nick, phoneNumber, emailToken, acceptTerms: true, socialRegistration: get().socialRegistration }) }));
    set({ user: toUser(await request<Me>('/me')), ready: true, socialRegistration: null });
  },
  logIn: async (email, password) => {
    await saveTokens(await request('/auth/login', { method: 'POST', body: JSON.stringify({ ...(email.includes('@') ? { email } : { loginId: email }), password, socialRegistration: get().socialRegistration }) }));
    set({ user: toUser(await me()), ready: true, socialRegistration: null });
  },
  signOut: async () => {
    await saveTokens(null);
    set({ user: null, socialRegistration: null });
  },
}));
