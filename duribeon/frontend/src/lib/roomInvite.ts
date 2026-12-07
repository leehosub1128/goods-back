import Constants, { ExecutionEnvironment } from 'expo-constants';
import { createURL } from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { normalizeInviteCode } from '@/data/groups';
import { BASE } from '@/lib/api';

const pendingKey = 'duribeon.pending.room-invite';
const loginWindowMs = 60 * 60 * 1000;

export function invitationMessage(name: string, code: string) {
  const path = `invite/${code}`;
  const lines = [`두리번 ‘${name}’ 방에 초대해요.`, `${BASE}/${path}`, `초대 코드 ${code}`];
  if (Platform.OS !== 'web' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    const url = createURL(path);
    if (/^exps?:\/\/[^/]+\/--\/invite\//.test(url)) lines.push(`Expo Go에서 열기: ${url}`);
  }
  return lines.join('\n');
}

export async function rememberInvite(code: string) {
  const value = `${Date.now()}:${code}`;
  if (Platform.OS === 'web') sessionStorage.setItem(pendingKey, value);
  else await SecureStore.setItemAsync(pendingKey, value);
}

export async function pendingInvite() {
  const value = Platform.OS === 'web' ? sessionStorage.getItem(pendingKey) : await SecureStore.getItemAsync(pendingKey);
  if (!value) return;
  const [savedAt, code] = value.split(':');
  const age = Date.now() - Number(savedAt);
  const validCode = age >= 0 && age < loginWindowMs ? normalizeInviteCode(code) : undefined;
  if (!validCode) await clearInvite();
  return validCode;
}

export async function clearInvite() {
  if (Platform.OS === 'web') sessionStorage.removeItem(pendingKey);
  else await SecureStore.deleteItemAsync(pendingKey);
}
