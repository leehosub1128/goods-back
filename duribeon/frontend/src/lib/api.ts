// 두리번 서버(duribeon-server) 호출. 토큰은 기기 보안 저장소에 두고, 401이면 한 번 갱신해 다시 보낸다.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const BASE = (process.env.EXPO_PUBLIC_API_URL?.trim() || 'http://localhost:8080').replace(/\/$/, '');

export type Tokens = { accessToken: string; refreshToken: string; expiresIn: number };
const KEY = 'duribeon.tokens';
let tokens: Tokens | null = null;
let refreshing: Promise<boolean> | null = null;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function loadTokens() {
  const raw = Platform.OS === 'web' ? globalThis.sessionStorage?.getItem(KEY) : await SecureStore.getItemAsync(KEY);
  tokens = raw ? JSON.parse(raw) : null;
  return !!tokens;
}

export async function saveTokens(t: Tokens | null) {
  tokens = t;
  if (Platform.OS === 'web') {
    if (t) globalThis.sessionStorage?.setItem(KEY, JSON.stringify(t));
    else globalThis.sessionStorage?.removeItem(KEY);
    return;
  }
  if (t) await SecureStore.setItemAsync(KEY, JSON.stringify(t));
  else await SecureStore.deleteItemAsync(KEY);
}

export const refreshToken = () => tokens?.refreshToken;
export const accessToken = () => tokens?.accessToken;

async function refresh(): Promise<boolean> {
  if (!tokens) return false;
  refreshing ??= (async () => {
    try {
      const r = await fetch(`${BASE}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: tokens!.refreshToken }) });
      if (!r.ok) { await saveTokens(null); return false; }
      await saveTokens(await r.json());
      return true;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

const MESSAGES: Record<number, string> = {
  400: '입력한 내용을 다시 확인해 주세요.',
  401: '다시 로그인해 주세요.',
  404: '찾을 수 없어요.',
  409: '이미 사용 중인 아이디 또는 이메일이에요.',
  429: '잠시 뒤 다시 요청해 주세요.',
  413: '사진은 5MB, 영상은 32MB까지 올릴 수 있어요.',
  415: '사진(JPG·PNG, 2400만 화소 이하)이나 재생 가능한 영상(MP4·MOV·WebM)을 골라 주세요.',
};

export type RequestSender = (url: string, init: RequestInit) => Promise<Response>;

export async function request<T>(path: string, init: RequestInit = {}, retry = true, send?: RequestSender): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (!(init.body instanceof FormData) && init.body) headers['Content-Type'] = 'application/json';
  if (tokens) headers.Authorization = `Bearer ${tokens.accessToken}`;
  let res: Response;
  try {
    res = await (send ?? fetch)(`${BASE}${path}`, { ...init, headers });
  } catch (error) {
    if (send && error instanceof Error) throw error;
    throw new ApiError(0, '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.');
  }
  if (res.status === 401 && retry && !path.startsWith('/auth/') && (await refresh())) return request<T>(path, init, false, send);
  if (!res.ok) throw new ApiError(res.status, MESSAGES[res.status] ?? '잠시 뒤 다시 해 주세요.');
  if (res.status === 204 || res.status === 202) return undefined as T;
  return res.json() as Promise<T>;
}

/** 로그인 도중 네트워크가 끊겨도 재시도할 수 있게 요청과 응답 본문 읽기에 기한을 둔다. */
export async function loginRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    return await request<T>(path, { ...init, signal: controller.signal }, false);
  } catch (err) {
    if (controller.signal.aborted) throw new Error('두리번 서버 응답이 늦어지고 있어요. 연결을 확인하고 로그인을 다시 시작해 주세요.');
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

/** 서버 사진은 권한 검사를 거치므로 Bearer 헤더와 함께 읽는다. */
export function photoSource(path?: string | null) {
  if (!path) return undefined;
  return { uri: path.startsWith('http') ? path : `${BASE}${path}`, headers: tokens ? { Authorization: `Bearer ${tokens.accessToken}` } : undefined };
}
