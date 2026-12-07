import {z} from 'zod';
import {request} from './core';

const pendingKey = 'storeflow.socialLogin';
const providerSchema = z.enum(['google', 'kakao']);
const pendingSchema = z.object({state: z.string(), provider: providerSchema});

export async function beginWebSocialLogin(provider: 'google' | 'kakao') {
  const authorization = await request('auth/oauth2/' + provider + '/web',
    z.object({authorizationUrl: z.string().url(), state: z.string()}), {
      method: 'post', json: {redirectUri: window.location.origin + '/oauth/callback'},
    });
  const url = new URL(authorization.authorizationUrl);
  const host = provider === 'google' ? 'accounts.google.com' : 'kauth.kakao.com';
  if (url.protocol !== 'https:' || url.hostname !== host) throw new Error('로그인 주소를 확인할 수 없습니다.');
  window.sessionStorage.setItem(pendingKey, JSON.stringify({state: authorization.state, provider}));
  window.location.assign(url.toString());
}

export async function completeWebSocialLogin(): Promise<string | null> {
  if (window.location.pathname !== '/oauth/callback') return null;
  const params = new URLSearchParams(window.location.search);
  const saved = window.sessionStorage.getItem(pendingKey);
  window.sessionStorage.removeItem(pendingKey);
  window.history.replaceState(null, '', '/');
  const pending = pendingSchema.safeParse(saved ? JSON.parse(saved) : null);
  if (!pending.success || !params.get('state') || pending.data.state !== params.get('state'))
    throw new Error('로그인 요청을 확인할 수 없습니다. 다시 로그인해 주세요.');
  if (params.has('error')) throw new Error('소셜 로그인이 취소되었습니다.');
  const code = params.get('code');
  if (!code) throw new Error('소셜 인증 코드가 없습니다. 다시 로그인해 주세요.');
  const session = await request('auth/oauth2/' + pending.data.provider + '/exchange',
    z.object({accessToken: z.string()}), {
      method: 'post', json: {state: pending.data.state, code}, timeout: 45_000,
    });
  return session.accessToken;
}
