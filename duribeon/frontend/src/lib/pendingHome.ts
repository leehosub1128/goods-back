// 가입 전에 고른 내 동네: 아직 계정이 없어 계정별 설정(prefs)에 둘 수 없으므로 기기에 잠깐 두었다가
// 가입·로그인이 끝나면 그 계정의 내 동네 목록에 더한다.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { usePrefs, type Home } from '@/lib/prefs';

const KEY = 'duribeon.pendingHome.v1';

export const savePendingHome = (h: Home) => AsyncStorage.setItem(KEY, JSON.stringify(h));
export async function peekPendingHome(): Promise<Home | undefined> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Home) : undefined;
}

/** 로그인한 계정으로 옮긴다. 옮겼으면 그 동네를 돌려준다. */
export async function applyPendingHome(): Promise<Home | undefined> {
  const h = await peekPendingHome();
  if (!h) return undefined;
  const prefs = usePrefs.getState();
  await prefs.load();
  // 이미 동네가 있는 계정이면 하나 더 더한다(내 동네는 여러 곳일 수 있다)
  await usePrefs.getState().addHome(h);
  await AsyncStorage.removeItem(KEY);
  return h;
}
