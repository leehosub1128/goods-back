import {afterEach, expect, it, vi} from 'vitest';
import {Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {readSession, saveSession, clearSession} from './authSession';

afterEach(() => { Platform.OS = 'web'; vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('restores a tab session and deletes it on logout', async () => {
  const values = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key)});
  await saveSession('test-only-token');
  expect(await readSession()).toBe('test-only-token');
  await clearSession();
  expect(await readSession()).toBeNull();
});

it('uses OS secure storage on native and tolerates unavailable reads', async () => {
  Platform.OS = 'android';
  await saveSession('test-only-token');
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('storeflow.session', 'test-only-token');
  vi.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('locked'));
  expect(await readSession()).toBeNull();
  await clearSession();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('storeflow.session');
});
