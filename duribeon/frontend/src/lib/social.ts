import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform } from 'react-native';
import { BASE, loginRequest, type Tokens } from './api';
import { useSession } from '@/store';

const key = 'duribeon.social.verifier';
const nativeReturn = 'duribeon://oauth-return';
const web = Platform.OS === 'web';
const manual = () => web
  ? !['http://localhost:8081', 'http://127.0.0.1:8081'].includes(window.location.origin)
  : Constants.executionEnvironment === 'storeClient';

async function readVerifier() {
  return web ? sessionStorage.getItem(key) : SecureStore.getItemAsync(key);
}

export async function hasPendingManualLogin() {
  return manual() && !!(await readVerifier());
}

async function storeVerifier(value: string | null) {
  if (web) {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } else if (value) await SecureStore.setItemAsync(key, value);
  else await SecureStore.deleteItemAsync(key);
}

export async function beginSocial(provider: 'google' | 'kakao', onManual: () => void) {
  const useCode = manual();
  // Open the manual web tab during the click, before the first asynchronous request.
  const popup = web && useCode ? window.open('about:blank', '_blank') : null;
  if (web && useCode && !popup) throw new Error('브라우저에서 두리번 팝업을 허용해 주세요.');
  if (popup) popup.opener = null;
  try {
    const returnTo = useCode ? 'manual' : web ? window.location.origin + '/oauth-return' : nativeReturn;
    const { url, verifier } = await loginRequest<{url: string; verifier: string}>('/auth/oauth/' + provider + '/start', {
      method: 'POST', body: JSON.stringify({ returnTo }),
    });
    if (new URL(url).origin !== new URL(BASE).origin) throw new Error('서버의 로그인 주소를 확인해 주세요.');
    await storeVerifier(verifier);
    if (useCode) {
      onManual();
      if (popup) popup.location.replace(url);
      // Expo Go returns via the displayed code, so it does not need an in-app auth session.
      else await Linking.openURL(url);
      return;
    }
    if (web) { window.location.assign(url); return; }
    const result = await WebBrowser.openAuthSessionAsync(url, nativeReturn);
    if (result.type === 'success') {
      const ticket = new URL(result.url).searchParams.get('ticket');
      if (ticket) return ticket;
      throw new Error('소셜 로그인을 취소했어요.');
    }
  } catch (error) {
    popup?.close();
    throw error;
  }
}

let active: { ticket: string; promise: Promise<'map' | 'login'> } | undefined;
export function finishSocial(ticket: string) {
  if (active?.ticket === ticket) return active.promise;
  const promise = exchange(ticket);
  active = { ticket, promise };
  promise.catch(() => { if (active?.promise === promise) active = undefined; });
  return promise;
}

async function exchange(ticket: string): Promise<'map' | 'login'> {
  const verifier = await readVerifier();
  if (!verifier) throw new Error('로그인을 시작한 기기에서 다시 시도해 주세요.');
  const result = await loginRequest<{ tokens: Tokens | null; registration: string | null }>('/auth/oauth/exchange', {
    method: 'POST', body: JSON.stringify({ ticket, verifier }),
  });
  await storeVerifier(null);
  const session = useSession.getState();
  if (result.tokens) {
    await session.finishSocial(result.tokens);
    return 'map';
  }
  if (!result.registration) throw new Error('소셜 로그인을 다시 시작해 주세요.');
  session.setSocialRegistration(result.registration);
  return 'login';
}
